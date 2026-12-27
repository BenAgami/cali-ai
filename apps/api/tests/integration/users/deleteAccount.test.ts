import { randomUUID } from "node:crypto";

import type { Application } from "express";
import { StatusCodes } from "http-status-codes";
import supertest from "supertest";

import { API_ERROR_CODES, type AuthSession } from "@repo/common";
import { type getPrismaClient, ProcessingStatus } from "@repo/db";

import {
  ACCOUNT_CLEANUP_JOB_NAME,
  ANALYSIS_JOB_NAME,
  accountCleanupQueue,
  formAnalysisQueue,
  maintenanceQueue,
} from "../../../src/lib/queues";
import accountDeletionService from "../../../src/services/accountDeletionService";
import analysisStateService from "../../../src/services/analysisStateService";
import {
  encodeCapture,
  KEYPOINTS_FORMAT,
} from "../../../src/utils/captureCodec";
import { startWorkers, stopWorkers } from "../../../src/workers";

import { buildSyntheticCapture } from "../../unit/helpers/syntheticPose";
import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { createExercise } from "../helpers/db/exerciseHelper";
import {
  closeQueueConnections,
  resetAccountCleanupQueue,
  resetAnalysisQueue,
} from "../helpers/queue";
import {
  refreshToken,
  registerVerifiedUser,
} from "../helpers/requestSender/authRequests";
import {
  getMyUser,
  postMyDeletion,
} from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

const PASSWORD = "SecurePassword123!";

describe("POST /api/users/me/deletion", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;
  let exerciseId: number;
  let milestoneDefinitionId: number;

  const register = async (email?: string) => {
    const builder = new RegisterUserBuilder().setPassword(PASSWORD);
    const dto = (email ? builder.setEmail(email) : builder).build();
    const response = await registerVerifiedUser(app, dto);
    expect(response.status).toBe(StatusCodes.CREATED);

    const session = (response.body as { data: AuthSession }).data;
    const { id } = await prisma.user.findUniqueOrThrow({
      where: { uuid: session.user.uuid },
    });
    return { ...session, id, uuid: session.user.uuid, email: dto.email ?? "" };
  };

  /**
   * Gives the user a row in every table that holds user data. Registration
   * already created the refresh token and the email code.
   */
  const seedUserData = async (userId: number) => {
    await prisma.userGoal.create({
      data: { userId, goalType: "STRENGTH", title: "Goal" },
    });
    await prisma.bodyMetric.create({
      data: { userId, heightCm: 180, weightKg: 75 },
    });
    const generation = await prisma.workoutGeneration.create({
      data: { userId, goalText: "Goal", promptVersion: "v1" },
    });
    const plan = await prisma.workoutPlan.create({
      data: {
        userId,
        name: "Plan",
        generationId: generation.id,
        exercises: { create: { exerciseId, position: 0 } },
      },
    });
    const run = await prisma.workoutRun.create({
      data: { userId, workoutPlanId: plan.id },
    });
    const recordedSet = await prisma.recordedSet.create({
      data: {
        userId,
        exerciseId,
        workoutPlanId: plan.id,
        workoutRunId: run.id,
        processingStatus: ProcessingStatus.COMPLETED,
        poseCapture: {
          create: {
            keypoints: new Uint8Array([1]),
            keypointsFormat: KEYPOINTS_FORMAT,
            poseModelName: "model",
            poseModelVersion: "1",
            fps: 15,
            frameCount: 1,
            durationSec: 1,
          },
        },
        analysisRetries: { create: {} },
        analysisResult: {
          create: {
            findings: {
              create: {
                findingType: "POSITIVE",
                title: "Finding",
                description: "Finding",
              },
            },
          },
        },
      },
    });
    await prisma.userMilestone.create({
      data: { userId, milestoneDefinitionId, recordedSetId: recordedSet.id },
    });
  };

  /** Counts whole tables, so rows that lost their parent are seen too. */
  const countAllRows = async () => ({
    users: await prisma.user.count(),
    refreshTokens: await prisma.refreshToken.count(),
    emailCodes: await prisma.emailCode.count(),
    goals: await prisma.userGoal.count(),
    bodyMetrics: await prisma.bodyMetric.count(),
    generations: await prisma.workoutGeneration.count(),
    plans: await prisma.workoutPlan.count(),
    planExercises: await prisma.workoutExercise.count(),
    runs: await prisma.workoutRun.count(),
    recordedSets: await prisma.recordedSet.count(),
    captures: await prisma.poseCapture.count(),
    retries: await prisma.analysisRetry.count(),
    results: await prisma.analysisResult.count(),
    findings: await prisma.analysisFinding.count(),
    milestones: await prisma.userMilestone.count(),
  });

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
    exerciseId = (await createExercise(prisma, { code: "push_up" })).id;
    milestoneDefinitionId = (
      await prisma.milestoneDefinition.create({
        data: { code: "first", name: "First", description: "First" },
      })
    ).id;
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
    await resetAccountCleanupQueue();
  });

  afterAll(async () => {
    await resetAccountCleanupQueue();
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  it("deletes the user's rows in every table and nobody else's", async () => {
    const other = await register();
    await seedUserData(other.id);
    const onlyOther = await countAllRows();
    expect(Object.values(onlyOther).every((count) => count === 1)).toBe(true);

    const user = await register();
    await seedUserData(user.id);

    const response = await postMyDeletion(
      app,
      { password: PASSWORD },
      user.token,
    );

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    expect(await countAllRows()).toEqual(onlyOther);
    expect((await getMyUser(app, other.token)).status).toBe(StatusCodes.OK);
  });

  it("queues a delayed cleanup of the user's files", async () => {
    const user = await register();

    await postMyDeletion(app, { password: PASSWORD }, user.token);

    const jobs = await accountCleanupQueue.getDelayed();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.name).toBe(ACCOUNT_CLEANUP_JOB_NAME);
    expect(jobs[0]?.data).toEqual({ userUuid: user.uuid });
  });

  it("deletes nothing for a wrong password", async () => {
    const user = await register();

    const response = await postMyDeletion(
      app,
      { password: "WrongPassword123!" },
      user.token,
    );

    expect(response.status).toBe(StatusCodes.FORBIDDEN);
    expect(response.body.code).toBe(API_ERROR_CODES.INCORRECT_PASSWORD);
    expect((await getMyUser(app, user.token)).status).toBe(StatusCodes.OK);
    expect(await accountCleanupQueue.getDelayed()).toHaveLength(0);
  });

  it("returns 400 without a password and 401 without a token", async () => {
    const user = await register();

    expect((await postMyDeletion(app, {}, user.token)).status).toBe(
      StatusCodes.BAD_REQUEST,
    );
    expect((await postMyDeletion(app, { password: PASSWORD })).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
  });

  it("rejects the old tokens on every authenticated route", async () => {
    const user = await register();
    await postMyDeletion(app, { password: PASSWORD }, user.token);

    const routes = [
      ["get", "/api/users/me"],
      ["patch", "/api/users/me"],
      ["post", "/api/users/me/avatar-upload-url"],
      ["post", "/api/users/me/goals"],
      ["post", "/api/users/me/body-metrics"],
      ["post", "/api/users/me/ai-consent"],
      ["post", "/api/users/me/deletion"],
      ["post", "/api/auth/email-verification"],
      ["post", "/api/auth/email-verification/confirm"],
      ["patch", "/api/auth/email-verification/email"],
      ["get", "/api/workout-plans"],
      ["post", "/api/workout-plans"],
      ["post", "/api/workout-plans/generate"],
      ["get", "/api/workout-plans/1"],
      ["patch", "/api/workout-plans/1"],
      ["delete", "/api/workout-plans/1"],
      ["post", "/api/workout-plans/1/runs"],
      ["patch", "/api/workout-plans/1/runs/1"],
      ["get", "/api/workout-plans/1/recorded-sets"],
      ["get", "/api/recorded-sets"],
      ["post", "/api/recorded-sets"],
      ["post", "/api/recorded-sets/1/capture"],
      ["post", "/api/recorded-sets/1/analysis/retry"],
      ["get", "/api/recorded-sets/1/analysis"],
      ["get", "/api/recorded-sets/1/status"],
    ] as const;
    for (const [method, path] of routes) {
      const client = supertest(app);
      const response = await client[method](path).set(
        "Authorization",
        `Bearer ${user.token}`,
      );
      expect([path, response.status]).toEqual([path, StatusCodes.UNAUTHORIZED]);
    }

    expect((await refreshToken(app, user.refreshToken)).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
  });

  it("lets the same email register again with an empty account", async () => {
    const user = await register();
    await seedUserData(user.id);
    await postMyDeletion(app, { password: PASSWORD }, user.token);

    const again = await register(user.email);

    expect(again.uuid).not.toBe(user.uuid);
    const profile = await getMyUser(app, again.token);
    expect(profile.body.data).toMatchObject({ goals: [], bodyMetric: null });
    expect(await prisma.recordedSet.count()).toBe(0);
  });

  it("survives a deletion in the middle of an analysis", async () => {
    const user = await register();
    const payload = buildSyntheticCapture({ exercise: "push_up", reps: 5 });
    const recordedSet = await prisma.recordedSet.create({
      data: {
        userId: user.id,
        exerciseId,
        processingStatus: ProcessingStatus.PENDING,
      },
    });
    const jobId = `analysis-${randomUUID()}`;
    const { captureId } = await analysisStateService.startRunWithCapture(
      recordedSet.id,
      {
        keypoints: await encodeCapture(payload),
        keypointsFormat: KEYPOINTS_FORMAT,
        poseModelName: payload.poseModelName,
        poseModelVersion: payload.poseModelVersion,
        fps: payload.fps,
        frameCount: payload.frameCount,
        durationSec: payload.durationSec,
        cameraView: null,
        deviceModel: null,
        appVersion: null,
      },
      jobId,
      user.id,
    );

    const complete =
      analysisStateService.completeRunWithResult.bind(analysisStateService);
    const completeSpy = vi
      .spyOn(analysisStateService, "completeRunWithResult")
      .mockImplementation(async (...args) => {
        await accountDeletionService.deleteAccount(user.uuid, {
          password: PASSWORD,
        });
        return complete(...args);
      });

    await resetAnalysisQueue();
    await startWorkers();
    try {
      await formAnalysisQueue.add(
        ANALYSIS_JOB_NAME,
        { recordedSetId: recordedSet.id, captureId },
        { jobId },
      );
      await vi.waitFor(
        async () => {
          const job = await formAnalysisQueue.getJob(jobId);
          expect(await job?.isCompleted()).toBe(true);
        },
        { timeout: 20_000, interval: 100 },
      );
    } finally {
      await stopWorkers();
      await maintenanceQueue.obliterate({ force: true });
      await resetAnalysisQueue();
    }

    expect(completeSpy).toHaveBeenCalledTimes(1);
    expect(await countAllRows()).toEqual(
      Object.fromEntries(Object.keys(await countAllRows()).map((k) => [k, 0])),
    );
  });
});
