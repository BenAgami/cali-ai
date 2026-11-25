import { randomUUID } from "node:crypto";

import type { Application } from "express";

import { type getPrismaClient, SessionStatus } from "@repo/db";
import { type PoseCapturePayload } from "@repo/common";

import { env } from "../../../src/config/env";
import { closeProgressBus } from "../../../src/lib/progressBus";
import {
  ANALYSIS_JOB_NAME,
  formAnalysisQueue,
  maintenanceQueue,
} from "../../../src/lib/queue";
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
import { registerUser } from "../helpers/requestSender/authRequests";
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

  const createSession = async () =>
    prisma.workoutSession.create({
      data: { userId, exerciseId, processingStatus: SessionStatus.PENDING },
    });

  const reload = async (id: number) =>
    prisma.workoutSession.findUniqueOrThrow({ where: { id } });

  const waitForStatus = async (id: number, status: SessionStatus) =>
    vi.waitFor(
      async () => {
        expect((await reload(id)).processingStatus).toBe(status);
      },
      { timeout: 20_000, interval: 100 },
    );

  const enqueue = async (
    sessionId: number,
    payload: PoseCapturePayload,
    jobId = newJobId(),
  ) => {
    const { captureId } = await analysisStateService.startRunWithCapture(
      sessionId,
      captureInsert(await encodeCapture(payload), payload),
      jobId,
      userId,
    );
    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { sessionId, captureId },
      { jobId },
    );
    return { captureId, jobId };
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());

    const dto = new RegisterUserBuilder().build();
    await registerUser(app, dto);
    const user = await prisma.user.findFirstOrThrow({
      where: { email: dto.email },
    });
    // No level, goal, body metrics or AI consent: analysis needs none of them.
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
    await formAnalysisQueue.close();
    await maintenanceQueue.close();
    await closeProgressBus();
    await redisConnection.quit();
    await teardownIntegrationTest(prisma);
  });

  it("scores a synthetic 5-rep push-up and stores one SCORED result", async () => {
    const session = await createSession();

    await enqueue(session.id, buildPayload());

    await waitForStatus(session.id, SessionStatus.COMPLETED);
    const row = await reload(session.id);
    expect(row.analysisStage).toBe("COMPLETED");
    expect(row.processingFinishedAt).not.toBeNull();

    const results = await prisma.analysisResult.findMany({
      where: { sessionId: session.id },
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
    const session = await createSession();

    await enqueue(
      session.id,
      buildSyntheticCapture({ exercise: "push_up", reps: 1 }),
    );

    await waitForStatus(session.id, SessionStatus.COMPLETED);
    const result = await prisma.analysisResult.findUniqueOrThrow({
      where: { sessionId: session.id },
    });
    expect(result.outcome).toBe("UNTRACKABLE");
    expect(result.formScore).toBeNull();
    expect(result.untrackableReasons).toContain("NO_REPS_DETECTED");
  });

  it("compares a set with the previous one: a fault from last time that is gone", async () => {
    const shallow = await createSession();
    await enqueue(
      shallow.id,
      buildSyntheticCapture({ exercise: "push_up", reps: 5, depthDeg: 125 }),
    );
    await waitForStatus(shallow.id, SessionStatus.COMPLETED);
    const shallowResult = await prisma.analysisResult.findUniqueOrThrow({
      where: { sessionId: shallow.id },
      include: { findings: true },
    });
    expect(shallowResult.findings.map((f) => f.code)).toContain(
      "PU_SHALLOW_DEPTH",
    );

    const clean = await createSession();
    await enqueue(clean.id, buildPayload());
    await waitForStatus(clean.id, SessionStatus.COMPLETED);

    const result = await prisma.analysisResult.findUniqueOrThrow({
      where: { sessionId: clean.id },
      include: { findings: { orderBy: { sortOrder: "asc" } } },
    });
    const [firstPositive] = result.findings.filter(
      (f) => f.findingType === "POSITIVE",
    );
    expect(firstPositive?.description.toLowerCase()).toContain("shallow depth");
  });

  it("fails a 17-keypoint capture with CAPTURE_INVALID", async () => {
    const session = await createSession();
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

    await enqueue(session.id, legacy);

    await waitForStatus(session.id, SessionStatus.FAILED);
    expect((await reload(session.id)).failureReason).toBe("CAPTURE_INVALID");
    expect(
      await prisma.analysisResult.count({ where: { sessionId: session.id } }),
    ).toBe(0);
  });

  it("fails a corrupt capture with CAPTURE_INVALID and no retries", async () => {
    const session = await createSession();
    const jobId = newJobId();
    const { captureId } = await analysisStateService.startRunWithCapture(
      session.id,
      captureInsert(Buffer.from("not gzip"), buildPayload()),
      jobId,
      userId,
    );

    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { sessionId: session.id, captureId },
      { jobId },
    );

    await waitForStatus(session.id, SessionStatus.FAILED);
    const row = await reload(session.id);
    expect(row.failureReason).toBe("CAPTURE_INVALID");
    expect((await formAnalysisQueue.getJob(jobId))?.attemptsMade).toBe(1);
  });

  it("discards every write from a stale job whose id is not the session's run", async () => {
    const session = await createSession();
    const currentJobId = newJobId();
    const staleJobId = newJobId();
    const payload = buildPayload();
    const { captureId } = await analysisStateService.startRunWithCapture(
      session.id,
      captureInsert(await encodeCapture(payload), payload),
      currentJobId,
      userId,
    );

    await formAnalysisQueue.add(
      ANALYSIS_JOB_NAME,
      { sessionId: session.id, captureId },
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

    const row = await reload(session.id);
    expect(row.processingStatus).toBe(SessionStatus.PROCESSING);
    expect(row.analysisStage).toBe("QUEUED");
    expect(row.bullmqJobId).toBe(currentJobId);
    expect(
      await prisma.analysisResult.count({ where: { sessionId: session.id } }),
    ).toBe(0);
  });

  it("registers the reaper as a job scheduler", async () => {
    const schedulers = await maintenanceQueue.getJobSchedulers();

    expect(schedulers).toHaveLength(1);
    expect(schedulers[0]?.every).toBe(env.analysis.reaperIntervalMs);
  });
});
