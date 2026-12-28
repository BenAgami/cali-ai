import { randomUUID } from "node:crypto";

import type { Application } from "express";
import { StatusCodes } from "http-status-codes";
import supertest from "supertest";

import { API_ERROR_CODES, type AuthSession } from "@repo/common";
import { type getPrismaClient, ProcessingStatus } from "@repo/db";

import { env } from "../../../src/config/env";
import {
  ACCOUNT_CLEANUP_JOB_NAME,
  ANALYSIS_JOB_NAME,
  accountCleanupQueue,
  emailQueue,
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
  resetEmailQueue,
} from "../helpers/queue";
import {
  refreshToken,
  registerUser,
  registerVerifiedUser,
} from "../helpers/requestSender/authRequests";
import { changeUnverifiedEmail } from "../helpers/requestSender/emailVerificationRequests";
import {
  getMyUser,
  postMyDeletion,
  postMyDeletionCode,
} from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

const PASSWORD = "SecurePassword123!";

describe("/api/users/me/deletion", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;
  let exerciseId: number;
  let milestoneDefinitionId: number;

  const register = async (email?: string, send = registerVerifiedUser) => {
    const builder = new RegisterUserBuilder().setPassword(PASSWORD);
    const dto = (email ? builder.setEmail(email) : builder).build();
    const response = await send(app, dto);
    expect(response.status).toBe(StatusCodes.CREATED);

    const session = (response.body as { data: AuthSession }).data;
    const { id } = await prisma.user.findUniqueOrThrow({
      where: { uuid: session.user.uuid },
    });
    return { ...session, id, uuid: session.user.uuid, email: dto.email ?? "" };
  };

  const queuedEmails = async (email: string, template: string) =>
    (await emailQueue.getWaiting()).filter(
      ({ data }) => data.to === email && data.template === template,
    );

  const queuedCode = async (
    email: string,
    template: "deletion-code" | "verification-code",
  ): Promise<string> => {
    const jobs = await queuedEmails(email, template);
    expect(jobs).toHaveLength(1);
    const { variables } = jobs[0].data;
    if (!("code" in variables)) throw new Error("No code was queued");
    return variables.code;
  };

  const requestCode = async (user: {
    token: string;
    email: string;
  }): Promise<string> => {
    const response = await postMyDeletionCode(app, user.token);
    expect(response.status).toBe(StatusCodes.ACCEPTED);
    return queuedCode(user.email, "deletion-code");
  };

  const deleteWithCode = async (user: { token: string; email: string }) =>
    postMyDeletion(app, { code: await requestCode(user) }, user.token);

  /** Any valid code that isn't one of the given ones. */
  const codeOtherThan = (...codes: string[]): string =>
    ["000000", "000001", "000002"].find((code) => !codes.includes(code))!;

  const expectCodeRejected = async (
    user: { token: string },
    code: string,
  ): Promise<void> => {
    const response = await postMyDeletion(app, { code }, user.token);
    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    expect((await getMyUser(app, user.token)).status).toBe(StatusCodes.OK);
    expect(await accountCleanupQueue.getDelayed()).toHaveLength(0);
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
    await resetEmailQueue();
  });

  afterAll(async () => {
    await resetAccountCleanupQueue();
    await resetEmailQueue();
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

    const response = await deleteWithCode(user);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    expect(await countAllRows()).toEqual(onlyOther);
    expect((await getMyUser(app, other.token)).status).toBe(StatusCodes.OK);
  });

  it("queues a delayed cleanup of the user's files and the notice", async () => {
    const user = await register();

    await deleteWithCode(user);

    const jobs = await accountCleanupQueue.getDelayed();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.name).toBe(ACCOUNT_CLEANUP_JOB_NAME);
    expect(jobs[0]?.data).toEqual({ userUuid: user.uuid });
    expect(await queuedEmails(user.email, "account-deleted")).toHaveLength(1);
  });

  it("passes the cooldown error through", async () => {
    const user = await register();
    await requestCode(user);

    const again = await postMyDeletionCode(app, user.token);

    expect(again.status).toBe(StatusCodes.TOO_MANY_REQUESTS);
    expect(again.body.code).toBe(API_ERROR_CODES.EMAIL_CODE_COOLDOWN);
  });

  it("deletes nothing for a wrong code, and stops the code after too many guesses", async () => {
    const user = await register();
    const code = await requestCode(user);
    const wrongCode = codeOtherThan(code);

    for (let guess = 0; guess < env.emailCode.maxAttempts; guess++) {
      await expectCodeRejected(user, wrongCode);
    }

    await expectCodeRejected(user, code);
  });

  it("lets the user delete with a new code after using up the first one", async () => {
    const user = await register();
    const wrongCode = codeOtherThan(await requestCode(user));

    // The limiters are off under `test`.
    const { runtimeEnv } = env;
    env.runtimeEnv = "development";
    try {
      for (let guess = 0; guess < env.emailCode.maxAttempts; guess++) {
        await expectCodeRejected(user, wrongCode);
      }
      await prisma.emailCode.updateMany({
        where: { userId: user.id },
        data: { createdAt: new Date(Date.now() - 120_000) },
      });
      await resetEmailQueue();

      expect((await deleteWithCode(user)).status).toBe(StatusCodes.NO_CONTENT);
    } finally {
      env.runtimeEnv = runtimeEnv;
    }
  });

  it.for([
    ["expired", { expiresAt: new Date(0) }],
    ["used", { consumedAt: new Date() }],
  ] as const)(
    "deletes nothing for a code that is %s",
    async ([_label, data]) => {
      const user = await register();
      const code = await requestCode(user);
      await prisma.emailCode.updateMany({
        where: { userId: user.id, purpose: "ACCOUNT_DELETION" },
        data,
      });

      await expectCodeRejected(user, code);
    },
  );

  it("deletes nothing for a code of another purpose or user", async () => {
    const user = await register();
    const other = await register();
    const verificationCode = await queuedCode(user.email, "verification-code");
    await expectCodeRejected(user, verificationCode);

    const otherCode = await requestCode(other);
    const ownCode = await requestCode(user);
    if (otherCode !== ownCode) await expectCodeRejected(user, otherCode);
    if (verificationCode !== ownCode) {
      await expectCodeRejected(user, verificationCode);
    }
  });

  it("deletes nothing when the cleanup can't be queued, and the code still works", async () => {
    const user = await register();
    const code = await requestCode(user);
    vi.spyOn(accountCleanupQueue, "add").mockRejectedValueOnce(
      new Error("redis down"),
    );

    const failed = await postMyDeletion(app, { code }, user.token);

    expect(failed.status).toBe(StatusCodes.SERVICE_UNAVAILABLE);
    expect((await getMyUser(app, user.token)).status).toBe(StatusCodes.OK);
    expect((await postMyDeletion(app, { code }, user.token)).status).toBe(
      StatusCodes.NO_CONTENT,
    );
  });

  it("returns 400 for a password without a code", async () => {
    const user = await register();

    for (const body of [{}, { password: PASSWORD }]) {
      const response = await postMyDeletion(app, body, user.token);
      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    }
    expect((await getMyUser(app, user.token)).status).toBe(StatusCodes.OK);
  });

  it("returns 401 without a token", async () => {
    expect((await postMyDeletionCode(app)).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
    expect((await postMyDeletion(app, { code: "123456" })).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
  });

  it("lets an unverified user delete their account", async () => {
    const user = await register(undefined, registerUser);

    const response = await deleteWithCode(user);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    expect(await prisma.user.count()).toBe(0);
  });

  it("stops a deletion code when the email changes", async () => {
    const user = await register(undefined, registerUser);
    const code = await requestCode(user);

    const changed = await changeUnverifiedEmail(
      app,
      user.token,
      `new-${user.email}`,
    );

    expect(changed.status).toBe(StatusCodes.OK);
    await expectCodeRejected(user, code);
  });

  it("rejects the old tokens on every authenticated route", async () => {
    const user = await register();
    await deleteWithCode(user);

    const routes = [
      ["get", "/api/users/me"],
      ["patch", "/api/users/me"],
      ["post", "/api/users/me/avatar-upload-url"],
      ["post", "/api/users/me/goals"],
      ["post", "/api/users/me/body-metrics"],
      ["post", "/api/users/me/ai-consent"],
      ["post", "/api/users/me/deletion/code"],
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
    await deleteWithCode(user);

    const again = await register(user.email);

    expect(again.uuid).not.toBe(user.uuid);
    const profile = await getMyUser(app, again.token);
    expect(profile.body.data).toMatchObject({ goals: [], bodyMetric: null });
    expect(await prisma.recordedSet.count()).toBe(0);
  });

  it("survives a deletion in the middle of an analysis", async () => {
    const user = await register();
    const code = await requestCode(user);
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
        await accountDeletionService.deleteAccount(user.uuid, { code });
        return complete(...args);
      });

    // The workers also send the queued emails.
    expect(env.email.transport).toBe("fake");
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
