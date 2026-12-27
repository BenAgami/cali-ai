import { randomUUID } from "node:crypto";

import type { Application } from "express";
import ms from "ms";

import { type getPrismaClient, ProcessingStatus } from "@repo/db";
import { type PoseCapturePayload } from "@repo/common";

import { env } from "../../../src/config/env";
import { closeProgressBus } from "../../../src/lib/progressBus";
import {
  ANALYSIS_JOB_NAME,
  closeQueues,
  DELETE_UNVERIFIED_ACCOUNTS_JOB_NAME,
  formAnalysisQueue,
  maintenanceQueue,
  REAP_STUCK_JOB_NAME,
} from "../../../src/lib/queues";
import { redisConnection } from "../../../src/lib/redis";
import { FEEDBACK_TEMPLATE_VERSION } from "../../../src/metrics/composeFeedback";
import analysisStateService, {
  type CaptureInsert,
} from "../../../src/services/analysisStateService";
import {
  encodeCapture,
  KEYPOINTS_FORMAT,
} from "../../../src/utils/captureCodec";
import { startWorkers, stopWorkers } from "../../../src/workers";

import { buildSyntheticCapture } from "../../unit/helpers/syntheticPose";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import { registerVerifiedUser } from "../helpers/requestSender/authRequests";
import { createExercise } from "../helpers/db/exerciseHelper";
import { RegisterUserBuilder } from "../builders/registerUserBuilder";

const buildPayload = (): PoseCapturePayload =>
  buildSyntheticCapture({ exercise: "push_up", reps: 5 });

const captureInsert = (
  keypoints: Uint8Array,
  payload: PoseCapturePayload,
): CaptureInsert => ({
  keypoints,
  keypointsFormat: KEYPOINTS_FORMAT,
  poseModelName: payload.poseModelName,
  poseModelVersion: payload.poseModelVersion,
  fps: payload.fps,
  frameCount: payload.frameCount,
  durationSec: payload.durationSec,
  cameraView: null,
  deviceModel: null,
  appVersion: null,
});

describe("analysis worker (real Redis + Postgres)", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;
  let userId: number;
  let exerciseId: number;

  const newJobId = () => `analysis-${randomUUID()}`;

  const createRecordedSet = async () =>
    prisma.recordedSet.create({
      data: { userId, exerciseId, processingStatus: ProcessingStatus.PENDING },
    });

  const reload = async (id: number) =>
    prisma.recordedSet.findUniqueOrThrow({ where: { id } });

  const waitForStatus = async (id: number, status: ProcessingStatus) =>
    vi.waitFor(
      async () => {
        expect((await reload(id)).processingStatus).toBe(status);
      },
      { timeout: 20_000, interval: 100 },
    );

  const enqueue = async (
    recordedSetId: number,
    payload: PoseCapturePayload,
    jobId = newJobId(),
  ) => {
    const { captureId } = await analysisStateService.startRunWithCapture(
      recordedSetId,
      captureInsert(await encodeCapture(payload), payload),
      jobId,
      userId,
    );
    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { recordedSetId, captureId },
      { jobId },
    );
    return { captureId, jobId };
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());

    const dto = new RegisterUserBuilder().build();
    await registerVerifiedUser(app, dto);
    const user = await prisma.user.findFirstOrThrow({
      where: { email: dto.email },
    });
    userId = user.id;
    exerciseId = (await createExercise(prisma, { code: "push_up" })).id;

    await formAnalysisQueue.obliterate({ force: true });
    await maintenanceQueue.obliterate({ force: true });
    await startWorkers();
  });

  afterAll(async () => {
    await stopWorkers();
    await formAnalysisQueue.obliterate({ force: true });
    await maintenanceQueue.obliterate({ force: true });
    await closeQueues();
    await closeProgressBus();
    await redisConnection.quit();
    await teardownIntegrationTest(prisma);
  });

  it("scores a synthetic 5-rep push-up and stores one SCORED result", async () => {
    const recordedSet = await createRecordedSet();

    await enqueue(recordedSet.id, buildPayload());

    await waitForStatus(recordedSet.id, ProcessingStatus.COMPLETED);
    const row = await reload(recordedSet.id);
    expect(row.analysisStage).toBe("COMPLETED");
    expect(row.processingFinishedAt).not.toBeNull();

    const results = await prisma.analysisResult.findMany({
      where: { recordedSetId: recordedSet.id },
      include: { findings: true },
    });
    expect(results).toHaveLength(1);
    const [result] = results;
    expect(result?.outcome).toBe("SCORED");
    expect(result?.summaryFeedback).toMatch(/5 reps/);
    expect(result?.rawFeedback).toMatchObject({
      templateVersion: FEEDBACK_TEMPLATE_VERSION,
    });
    expect(result?.formScore).toBeGreaterThanOrEqual(0);
    expect(result?.formScore).toBeLessThanOrEqual(100);
    const findings = result?.findings ?? [];
    expect(
      findings.filter((f) => f.findingType === "POSITIVE").length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      findings.filter((f) => f.findingType === "CORRECTION").length,
    ).toBeLessThanOrEqual(2);
    for (const finding of findings) {
      for (const rep of finding.repNumbers) {
        expect(rep).toBeGreaterThanOrEqual(1);
        expect(rep).toBeLessThanOrEqual(5);
      }
    }
  });

  it("completes a 1-rep capture as UNTRACKABLE", async () => {
    const recordedSet = await createRecordedSet();

    await enqueue(
      recordedSet.id,
      buildSyntheticCapture({ exercise: "push_up", reps: 1 }),
    );

    await waitForStatus(recordedSet.id, ProcessingStatus.COMPLETED);
    const result = await prisma.analysisResult.findUniqueOrThrow({
      where: { recordedSetId: recordedSet.id },
    });
    expect(result.outcome).toBe("UNTRACKABLE");
    expect(result.formScore).toBeNull();
    expect(result.untrackableReasons).toContain("NO_REPS_DETECTED");
  });

  it("compares a set with the previous one: a fault from last time that is gone", async () => {
    const shallow = await createRecordedSet();
    await enqueue(
      shallow.id,
      buildSyntheticCapture({ exercise: "push_up", reps: 5, depthDeg: 125 }),
    );
    await waitForStatus(shallow.id, ProcessingStatus.COMPLETED);
    const shallowResult = await prisma.analysisResult.findUniqueOrThrow({
      where: { recordedSetId: shallow.id },
      include: { findings: true },
    });
    expect(shallowResult.findings.map((f) => f.code)).toContain(
      "PU_SHALLOW_DEPTH",
    );

    const clean = await createRecordedSet();
    await enqueue(clean.id, buildPayload());
    await waitForStatus(clean.id, ProcessingStatus.COMPLETED);

    const result = await prisma.analysisResult.findUniqueOrThrow({
      where: { recordedSetId: clean.id },
      include: { findings: { orderBy: { sortOrder: "asc" } } },
    });
    const [firstPositive] = result.findings.filter(
      (f) => f.findingType === "POSITIVE",
    );
    expect(firstPositive?.description.toLowerCase()).toContain("shallow depth");
  });

  it("fails a 17-keypoint capture with CAPTURE_INVALID", async () => {
    const recordedSet = await createRecordedSet();
    const synthetic = buildPayload();
    const legacy: PoseCapturePayload = {
      ...synthetic,
      poseModelName: "movenet-lightning",
      poseModelVersion: "4",
      frames: synthetic.frames.map((frame) => ({
        ...frame,
        keypoints: frame.keypoints.slice(0, 17),
      })),
    };

    await enqueue(recordedSet.id, legacy);

    await waitForStatus(recordedSet.id, ProcessingStatus.FAILED);
    expect((await reload(recordedSet.id)).failureReason).toBe(
      "CAPTURE_INVALID",
    );
    expect(
      await prisma.analysisResult.count({
        where: { recordedSetId: recordedSet.id },
      }),
    ).toBe(0);
  });

  it("fails a corrupt capture with CAPTURE_INVALID and no retries", async () => {
    const recordedSet = await createRecordedSet();
    const jobId = newJobId();
    const { captureId } = await analysisStateService.startRunWithCapture(
      recordedSet.id,
      captureInsert(Buffer.from("not gzip"), buildPayload()),
      jobId,
      userId,
    );

    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { recordedSetId: recordedSet.id, captureId },
      { jobId },
    );

    await waitForStatus(recordedSet.id, ProcessingStatus.FAILED);
    const row = await reload(recordedSet.id);
    expect(row.failureReason).toBe("CAPTURE_INVALID");
    expect((await formAnalysisQueue.getJob(jobId))?.attemptsMade).toBe(1);
  });

  it("discards every write from a stale job whose id is not the recorded set's run", async () => {
    const recordedSet = await createRecordedSet();
    const currentJobId = newJobId();
    const staleJobId = newJobId();
    const payload = buildPayload();
    const { captureId } = await analysisStateService.startRunWithCapture(
      recordedSet.id,
      captureInsert(await encodeCapture(payload), payload),
      currentJobId,
      userId,
    );

    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { recordedSetId: recordedSet.id, captureId },
      { jobId: staleJobId },
    );

    await vi.waitFor(
      async () => {
        expect(
          await (await formAnalysisQueue.getJob(staleJobId))?.isCompleted(),
        ).toBe(true);
      },
      { timeout: 20_000, interval: 100 },
    );

    const row = await reload(recordedSet.id);
    expect(row.processingStatus).toBe(ProcessingStatus.PROCESSING);
    expect(row.analysisStage).toBe("QUEUED");
    expect(row.bullmqJobId).toBe(currentJobId);
    expect(
      await prisma.analysisResult.count({
        where: { recordedSetId: recordedSet.id },
      }),
    ).toBe(0);
  });

  it("registers the maintenance job schedulers", async () => {
    const schedulers = await maintenanceQueue.getJobSchedulers();
    const intervalByName = Object.fromEntries(
      schedulers.map(({ name, every }) => [name, every]),
    );

    expect(schedulers).toHaveLength(2);
    expect(intervalByName).toEqual({
      [REAP_STUCK_JOB_NAME]: env.analysis.reaperIntervalMs,
      [DELETE_UNVERIFIED_ACCOUNTS_JOB_NAME]: ms("1h"),
    });
  });
});
