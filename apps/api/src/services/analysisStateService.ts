import {
  getPrismaClient,
  ProcessingStatus,
  type ExperienceLevel,
  type Prisma,
} from "@repo/db";
import {
  ANALYSIS_LIMIT_MESSAGES,
  API_ERROR_CODES,
  type AnalysisFailureReason,
  type AnalysisStage,
  type AnalysisStatusEvent,
} from "@repo/common";

import { env } from "../config/env";
import { ConflictError, NotFoundError, TooManyRequestsError } from "../errors";
import { publishAnalysisEvent } from "../lib/progressBus";
import { logger, type Logger } from "../lib/logger";

import {
  progressPercent,
  toStatusEvent,
  type AnalysisSnapshot,
} from "../utils/analysisProgress";
import { getUserIdByUuid } from "../utils/getUserIdByUuid";
import {
  isPrismaKnownRequestError,
  PrismaErrorCode,
} from "../utils/prismaErrorCodes";
import { toError } from "../utils/toError";

export type CaptureInsert = {
  keypoints: Uint8Array;
  keypointsFormat: string;
  poseModelName: string;
  poseModelVersion: string;
  fps: number;
  frameCount: number;
  durationSec: number;
  cameraView: string | null;
  deviceModel: string | null;
  appVersion: string | null;
};

export const ANALYSIS_ALREADY_STARTED_MESSAGE =
  "Analysis already started for this recorded set";

export type RecordedSetSnapshot = AnalysisSnapshot & {
  bullmqJobId: string | null;
};

export type WorkerStage = Extract<
  AnalysisStage,
  "ANALYZING_REPS" | "WRITING_FEEDBACK"
>;

const SNAPSHOT_SELECT = {
  id: true,
  processingStatus: true,
  analysisStage: true,
  analysisStageProgress: true,
  failureReason: true,
  bullmqJobId: true,
} as const;

export const ONLY_FAILED_RETRYABLE_MESSAGE =
  "Only failed analyses can be retried";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayAgo = (): Date => new Date(Date.now() - DAY_MS);

export class AnalysisStateService {
  private get prisma() {
    return getPrismaClient();
  }

  private runResetData(jobId: string) {
    return {
      processingStatus: ProcessingStatus.PROCESSING,
      analysisStage: "QUEUED" as const,
      analysisStageProgress: null,
      processingStartedAt: new Date(),
      processingFinishedAt: null,
      failureReason: null,
      bullmqJobId: jobId,
    };
  }

  private runGuard(recordedSetId: number, jobId: string) {
    return {
      id: recordedSetId,
      processingStatus: ProcessingStatus.PROCESSING,
      bullmqJobId: jobId,
    };
  }

  /**
   * Makes one user's requests check the daily cap one at a time, so two
   * requests at once can't both slip past it.
   */
  private async lockUserQuota(
    tx: Prisma.TransactionClient,
    userId: number,
  ): Promise<void> {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  }

  async findOwnedRecordedSet(
    userUuid: string,
    recordedSetId: number,
  ): Promise<RecordedSetSnapshot & { userId: number }> {
    const userId = await getUserIdByUuid(this.prisma, userUuid);

    const recordedSet = await this.prisma.recordedSet.findFirst({
      where: { id: recordedSetId, userId },
      select: SNAPSHOT_SELECT,
    });

    if (!recordedSet) {
      throw new NotFoundError("Recorded set not found");
    }

    return { ...recordedSet, userId };
  }

  async startRunWithCapture(
    recordedSetId: number,
    capture: CaptureInsert,
    jobId: string,
    userId: number,
  ): Promise<{ captureId: number }> {
    const captureId = await this.prisma.$transaction(async (tx) => {
      await this.lockUserQuota(tx, userId);

      const acceptedCount = await tx.poseCapture.count({
        where: { recordedSet: { userId }, createdAt: { gte: dayAgo() } },
      });
      if (acceptedCount >= env.formAnalysis.dailyCap) {
        throw new TooManyRequestsError(
          ANALYSIS_LIMIT_MESSAGES.dailyAnalysis,
          API_ERROR_CODES.DAILY_ANALYSIS_LIMIT_REACHED,
        );
      }

      const { count } = await tx.recordedSet.updateMany({
        where: {
          id: recordedSetId,
          processingStatus: ProcessingStatus.PENDING,
        },
        data: this.runResetData(jobId),
      });

      if (count === 0) {
        throw new ConflictError(ANALYSIS_ALREADY_STARTED_MESSAGE);
      }

      try {
        const created = await tx.poseCapture.create({
          data: {
            recordedSetId,
            ...capture,
            keypoints: new Uint8Array(capture.keypoints),
          },
          select: { id: true },
        });
        return created.id;
      } catch (error) {
        if (
          isPrismaKnownRequestError(error) &&
          error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
        ) {
          throw new ConflictError(ANALYSIS_ALREADY_STARTED_MESSAGE);
        }
        throw error;
      }
    });

    await this.publishSnapshot(recordedSetId, logger);

    return { captureId };
  }

  async restartRun(
    recordedSetId: number,
    jobId: string,
    userId: number,
  ): Promise<{ captureId: number }> {
    const stored = await this.prisma.poseCapture.findFirst({
      where: { recordedSetId, keypoints: { not: null } },
      select: { id: true },
    });

    if (!stored) {
      throw new ConflictError(
        "No stored capture to retry for this recorded set",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.lockUserQuota(tx, userId);

      const acceptedRetryCount = await tx.analysisRetry.count({
        where: { recordedSet: { userId }, createdAt: { gte: dayAgo() } },
      });
      if (acceptedRetryCount >= env.formAnalysis.dailyRetryCap) {
        throw new TooManyRequestsError(
          ANALYSIS_LIMIT_MESSAGES.dailyRetry,
          API_ERROR_CODES.DAILY_RETRY_LIMIT_REACHED,
        );
      }

      const { count } = await tx.recordedSet.updateMany({
        where: { id: recordedSetId, processingStatus: ProcessingStatus.FAILED },
        data: this.runResetData(jobId),
      });
      if (count === 0) {
        throw new ConflictError(ONLY_FAILED_RETRYABLE_MESSAGE);
      }

      await tx.analysisRetry.create({ data: { recordedSetId } });
    });

    await this.publishSnapshot(recordedSetId, logger);

    return { captureId: stored.id };
  }

  async advanceStage(
    recordedSetId: number,
    jobId: string,
    stage: WorkerStage,
    subProgress?: number,
    log: Logger = logger,
  ): Promise<boolean> {
    const current = await this.prisma.recordedSet.findFirst({
      where: this.runGuard(recordedSetId, jobId),
      select: { analysisStage: true, analysisStageProgress: true },
    });

    if (!current) return false;

    const currentPercent = progressPercent(
      current.analysisStage ?? "QUEUED",
      current.analysisStageProgress,
    );
    if (progressPercent(stage, subProgress) < currentPercent) return false;

    const { count } = await this.prisma.recordedSet.updateMany({
      where: this.runGuard(recordedSetId, jobId),
      data: {
        analysisStage: stage,
        analysisStageProgress: subProgress ?? null,
      },
    });

    if (count === 0) return false;

    await this.publishSnapshot(recordedSetId, log);
    return true;
  }

  /**
   * Marks the run completed and saves its result together. Returns false,
   * saving nothing, if the run was already failed or replaced.
   */
  async completeRunWithResult(
    recordedSetId: number,
    jobId: string,
    write: (tx: Prisma.TransactionClient) => Promise<void>,
    log: Logger = logger,
  ): Promise<boolean> {
    const isCompleted = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.recordedSet.updateMany({
        where: this.runGuard(recordedSetId, jobId),
        data: {
          processingStatus: ProcessingStatus.COMPLETED,
          analysisStage: "COMPLETED",
          analysisStageProgress: null,
          processingFinishedAt: new Date(),
          failureReason: null,
        },
      });
      if (count === 0) return false;

      await write(tx);
      return true;
    });

    if (isCompleted) await this.publishSnapshot(recordedSetId, log);
    return isCompleted;
  }

  async failRun(
    recordedSetId: number,
    jobId: string,
    reason: AnalysisFailureReason,
    log: Logger = logger,
  ): Promise<boolean> {
    const { count } = await this.prisma.recordedSet.updateMany({
      where: this.runGuard(recordedSetId, jobId),
      data: {
        processingStatus: ProcessingStatus.FAILED,
        processingFinishedAt: new Date(),
        failureReason: reason,
      },
    });

    if (count === 0) return false;

    await this.publishSnapshot(recordedSetId, log);
    return true;
  }

  async reapStuck(
    now: Date = new Date(),
    log: Logger = logger,
  ): Promise<number[]> {
    const cutoff = new Date(now.getTime() - env.analysis.stuckTimeoutMs);

    const stuck = await this.prisma.recordedSet.findMany({
      where: {
        processingStatus: ProcessingStatus.PROCESSING,
        processingStartedAt: { lt: cutoff },
      },
      select: { id: true },
    });

    if (stuck.length === 0) return [];

    const ids = stuck.map((s) => s.id);

    await this.prisma.recordedSet.updateMany({
      where: {
        id: { in: ids },
        processingStatus: ProcessingStatus.PROCESSING,
        processingStartedAt: { lt: cutoff },
      },
      data: {
        processingStatus: ProcessingStatus.FAILED,
        failureReason: "TIMEOUT",
        processingFinishedAt: now,
      },
    });

    const reaped: number[] = [];
    for (const id of ids) {
      const snapshot = await this.publishSnapshot(
        id,
        log,
        (s) => s.processingStatus === ProcessingStatus.FAILED,
      );
      if (
        snapshot?.processingStatus === ProcessingStatus.FAILED &&
        snapshot.failureReason === "TIMEOUT"
      ) {
        reaped.push(id);
      }
    }

    return reaped;
  }

  /**
   * Deletes recorded sets still PENDING with no capture after the pending
   * timeout: the client never uploaded one, so they hold no data.
   */
  async deleteAbandonedPending(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - env.analysis.pendingTimeoutMs);

    const { count } = await this.prisma.recordedSet.deleteMany({
      where: {
        processingStatus: ProcessingStatus.PENDING,
        createdAt: { lt: cutoff },
        poseCapture: { is: null },
      },
    });

    return count;
  }

  async getCaptureForJob(
    recordedSetId: number,
    captureId: number,
  ): Promise<{
    id: number;
    keypoints: Uint8Array | null;
    keypointsFormat: string;
  } | null> {
    return this.prisma.poseCapture.findFirst({
      where: { id: captureId, recordedSetId },
      select: { id: true, keypoints: true, keypointsFormat: true },
    });
  }

  async getAnalysisJobContext(recordedSetId: number): Promise<{
    userId: number;
    exerciseId: number;
    exerciseCode: string;
    performedAt: Date;
    experienceLevel: ExperienceLevel | null;
  } | null> {
    const recordedSet = await this.prisma.recordedSet.findUnique({
      where: { id: recordedSetId },
      select: {
        userId: true,
        exerciseId: true,
        performedAt: true,
        exercise: { select: { code: true } },
        user: { select: { experienceLevel: true } },
      },
    });

    if (!recordedSet) return null;

    return {
      userId: recordedSet.userId,
      exerciseId: recordedSet.exerciseId,
      exerciseCode: recordedSet.exercise.code,
      performedAt: recordedSet.performedAt,
      experienceLevel: recordedSet.user.experienceLevel,
    };
  }

  async getStatusEvent(
    recordedSetId: number,
  ): Promise<AnalysisStatusEvent | null> {
    const snapshot = await this.prisma.recordedSet.findUnique({
      where: { id: recordedSetId },
      select: SNAPSHOT_SELECT,
    });

    return snapshot ? toStatusEvent(snapshot) : null;
  }

  /**
   * Publishes the recorded set's status event after a successful write. Never
   * throws and never awaits the publish: `IORedis` queues commands while Redis
   * is down, so awaiting would hang the caller. Queued publishes stay in order.
   */
  private async publishSnapshot(
    recordedSetId: number,
    log: Logger,
    shouldPublish: (snapshot: RecordedSetSnapshot) => boolean = () => true,
  ): Promise<RecordedSetSnapshot | null> {
    try {
      const snapshot = await this.prisma.recordedSet.findUnique({
        where: { id: recordedSetId },
        select: SNAPSHOT_SELECT,
      });
      if (!snapshot) return null;

      const event = shouldPublish(snapshot) ? toStatusEvent(snapshot) : null;
      if (event) {
        publishAnalysisEvent(event).catch((error: unknown) => {
          log.warn(
            { err: toError(error), recordedSetId },
            "Failed to publish analysis status event",
          );
        });
      }

      return snapshot;
    } catch (error) {
      log.warn(
        { err: toError(error), recordedSetId },
        "Failed to publish analysis status event",
      );
      return null;
    }
  }
}

export default new AnalysisStateService();
