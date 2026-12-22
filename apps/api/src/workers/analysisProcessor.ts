import { UnrecoverableError, type Job } from "bullmq";
import {
  ANALYSIS_FAILURE_REASONS,
  isFormAnalysisExercise,
  type AnalysisFailureReason,
  type FormAnalysisExercise,
  type PoseCapturePayload,
} from "@repo/common";
import type { Prisma } from "@repo/db";

import { logger } from "../lib/logger";
import type { AnalysisJobData } from "../lib/queues";
import { composeFeedback } from "../metrics/composeFeedback";
import { computeFormMetrics } from "../metrics/computeFormMetrics";
import { UnsupportedCaptureError } from "../metrics/preprocess";
import type { FormMetrics } from "../metrics/types";
import analysisResultQueryService from "../services/analysisResultQueryService";
import analysisStateService, {
  type WorkerStage,
} from "../services/analysisStateService";
import formAnalysisResultService from "../services/formAnalysisResultService";
import { decodeCapture, InvalidCaptureError } from "../utils/captureCodec";

const isFailureReason = (value: string): value is AnalysisFailureReason =>
  (ANALYSIS_FAILURE_REASONS as readonly string[]).includes(value);

const toFailureReason = (error: Error): AnalysisFailureReason => {
  if (error instanceof UnrecoverableError && isFailureReason(error.message)) {
    return error.message;
  }
  return "ANALYSIS_ERROR";
};

/** Decodes a stored capture and measures it; a bad capture can't be retried. */
const measureCapture = async (
  keypoints: Uint8Array,
  exerciseCode: FormAnalysisExercise,
): Promise<FormMetrics> => {
  let payload: PoseCapturePayload;
  try {
    payload = await decodeCapture(keypoints);
  } catch (error) {
    if (error instanceof InvalidCaptureError) {
      throw new UnrecoverableError("CAPTURE_INVALID");
    }
    throw error;
  }

  try {
    return computeFormMetrics(payload, exerciseCode);
  } catch (error) {
    if (error instanceof UnsupportedCaptureError) {
      throw new UnrecoverableError("CAPTURE_INVALID");
    }
    throw error;
  }
};

export const processAnalysisJob = async (
  job: Job<AnalysisJobData>,
): Promise<void> => {
  const { recordedSetId, captureId } = job.data;
  const jobId = job.id ?? "";
  const log = logger.child({ jobId, recordedSetId });

  const advance = (stage: WorkerStage, progress: number) =>
    analysisStateService.advanceStage(
      recordedSetId,
      jobId,
      stage,
      progress,
      log,
    );

  const complete = async (
    save: (tx: Prisma.TransactionClient) => Promise<void>,
  ) => {
    const isCompleted = await analysisStateService.completeRunWithResult(
      recordedSetId,
      jobId,
      save,
      log,
    );
    if (!isCompleted) {
      log.warn("Run state changed during processing; result discarded");
    }
  };

  const capture = await analysisStateService.getCaptureForJob(
    recordedSetId,
    captureId,
  );
  if (!capture?.keypoints) {
    throw new UnrecoverableError("CAPTURE_MISSING");
  }

  const jobContext =
    await analysisStateService.getAnalysisJobContext(recordedSetId);
  if (!jobContext || !isFormAnalysisExercise(jobContext.exerciseCode)) {
    throw new UnrecoverableError("ANALYSIS_ERROR");
  }
  const { exerciseCode } = jobContext;

  await advance("ANALYZING_REPS", 0);
  const metrics = await measureCapture(capture.keypoints, exerciseCode);
  await advance("ANALYZING_REPS", 1);

  if (metrics.outcome === "UNTRACKABLE") {
    log.info(
      { outcome: metrics.outcome, reasons: metrics.reasons },
      "Form metrics computed",
    );
    await complete((tx) =>
      formAnalysisResultService.saveUntrackable(tx, recordedSetId, metrics),
    );
    return;
  }

  log.info(
    {
      outcome: metrics.outcome,
      repCount: metrics.repCount,
      band: metrics.band,
    },
    "Form metrics computed",
  );

  await advance("WRITING_FEEDBACK", 0);

  const previous = await analysisResultQueryService.getPreviousSet({
    recordedSetId,
    userId: jobContext.userId,
    exerciseId: jobContext.exerciseId,
    performedAt: jobContext.performedAt,
    rubricVersion: metrics.rubricVersion,
  });
  const feedback = composeFeedback({
    metrics,
    experienceLevel: jobContext.experienceLevel,
    previous,
    seed: recordedSetId,
  });

  await complete((tx) =>
    formAnalysisResultService.saveScored(tx, recordedSetId, metrics, feedback),
  );
};

export const onAnalysisJobFailed = async (
  job: Job<AnalysisJobData> | undefined,
  error: Error,
): Promise<void> => {
  if (!job) return;

  const jobId = job.id ?? "";
  const log = logger.child({ jobId, recordedSetId: job.data.recordedSetId });

  const isFinal =
    error instanceof UnrecoverableError ||
    job.attemptsMade >= (job.opts.attempts ?? 1);

  if (!isFinal) {
    log.warn(
      { err: error, attempt: job.attemptsMade },
      "Analysis attempt failed; retrying",
    );
    return;
  }

  log.error({ err: error }, "Analysis job failed permanently");
  await analysisStateService.failRun(
    job.data.recordedSetId,
    jobId,
    toFailureReason(error),
    log,
  );
};
