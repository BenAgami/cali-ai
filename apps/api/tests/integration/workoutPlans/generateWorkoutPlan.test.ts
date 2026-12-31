import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import { ExerciseType, type getPrismaClient } from "@repo/db";
import { AI_CONSENT_VERSION, calculateAge } from "@repo/common";

import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import { registerVerifiedUser } from "../helpers/requestSender/authRequests";
import {
  deleteMyAiConsent,
  patchMyProfile,
  postMyAiConsent,
  postMyBodyMetrics,
  postMyGoal,
} from "../helpers/requestSender/usersRequests";
import {
  createWorkoutPlan,
  getWorkoutPlan,
  postGenerateWorkoutPlan,
} from "../helpers/requestSender/workoutPlansRequests";
import { createExercise } from "../helpers/db/exerciseHelper";
import { waitForLockWaiters } from "../helpers/db/lockHelper";
import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { env } from "../../../src/config/env";
import type { WorkoutPlanRequest } from "../../../src/lib/llm/types";
import { WORKOUT_PLAN_PROMPT_VERSION } from "../../../src/prompts/workoutPlanPrompt";

const { generateWorkoutPlan } = vi.hoisted(() => ({
  generateWorkoutPlan: vi.fn<(request: WorkoutPlanRequest) => unknown>(),
}));

vi.mock("../../../src/lib/llm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../src/lib/llm")>()),
  getLlmProvider: () => ({ generateWorkoutPlan }),
}));

const MODEL = "claude-haiku-5-5";
const BIRTH_DATE = "1990-05-17";
const GOAL = { goalText: "Build basic strength" };

const validResult = () => ({
  plan: {
    name: "Beginner Strength",
    note: null,
    exercises: [
      {
        exerciseCode: "push_up",
        sets: 3,
        reps: 10,
        durationSecs: null,
        restSecs: 90,
      },
      {
        exerciseCode: "squat",
        sets: 3,
        reps: 12,
        durationSecs: null,
        restSecs: 90,
      },
      {
        exerciseCode: "plank",
        sets: 3,
        reps: null,
        durationSecs: 20,
        restSecs: 60,
      },
    ],
  },
  model: MODEL,
  usage: { inputTokens: 100, outputTokens: 100 },
});

const invalidResult = () => {
  const result = validResult();
  result.plan.exercises = result.plan.exercises.map((e) => ({
    ...e,
    exerciseCode: "handstand",
  }));
  return result;
};

describe("POST /api/workout-plans/generate", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  const registerFresh = async () => {
    const dto = new RegisterUserBuilder().build();
    const res = await registerVerifiedUser(app, dto);
    return { token: res.body.data.token as string, email: dto.email! };
  };

  const completeProfile = async (token: string) => {
    await patchMyProfile(app, { experienceLevel: "BEGINNER" }, token);
    await postMyGoal(
      app,
      { goalType: "STRENGTH", title: "Get stronger" },
      token,
    );
  };

  const makeReadyUser = async () => {
    const user = await registerFresh();
    await completeProfile(user.token);
    await patchMyProfile(app, { birthDate: BIRTH_DATE }, user.token);
    await postMyBodyMetrics(app, { heightCm: 180, weightKg: 75 }, user.token);
    await postMyAiConsent(app, { version: AI_CONSENT_VERSION }, user.token);
    return user;
  };

  const seedGenerations = (userId: number, count: number) =>
    prisma.workoutGeneration.createMany({
      data: Array.from({ length: count }, () => ({
        userId,
        status: "FAILED" as const,
        goalText: "old",
        promptVersion: "workout-plan-v1",
      })),
    });

  const generateTwiceAtOnce = (userId: number, token: string) =>
    prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        const requests = [
          Promise.resolve(postGenerateWorkoutPlan(app, GOAL, token)),
          Promise.resolve(postGenerateWorkoutPlan(app, GOAL, token)),
        ];
        await waitForLockWaiters(prisma, 2);
        return requests;
      },
      { timeout: 10_000 },
    );

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
    await createExercise(prisma, {
      code: "push_up",
      displayName: "Push Up",
      exerciseType: ExerciseType.DYNAMIC,
    });
    await createExercise(prisma, {
      code: "squat",
      displayName: "Squat",
      exerciseType: ExerciseType.DYNAMIC,
    });
    await createExercise(prisma, {
      code: "plank",
      displayName: "Plank",
      exerciseType: ExerciseType.STATIC_HOLD,
    });
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  beforeEach(() => {
    generateWorkoutPlan.mockReset();
  });

  it("returns a preview and records a SUCCEEDED generation", async () => {
    const { token } = await makeReadyUser();
    generateWorkoutPlan.mockResolvedValue(validResult());

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.OK);
    expect(res.body.data.exercises).toHaveLength(3);
    expect(
      res.body.data.exercises.map(
        (e: { exercise: { code: string } }) => e.exercise.code,
      ),
    ).toEqual(["push_up", "squat", "plank"]);
    expect(typeof res.body.data.generationId).toBe("number");

    const row = await prisma.workoutGeneration.findUniqueOrThrow({
      where: { id: res.body.data.generationId },
    });
    expect(row.status).toBe("SUCCEEDED");
    expect(row.model).toBe(MODEL);
    expect(row.promptVersion).toBe(WORKOUT_PLAN_PROMPT_VERSION);
  });

  it("sends the age and sex to the LLM, and never the birth date", async () => {
    const { token } = await makeReadyUser();
    await patchMyProfile(app, { sex: "FEMALE" }, token);
    generateWorkoutPlan.mockResolvedValue(validResult());

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.OK);
    const [request] = generateWorkoutPlan.mock.calls[0];
    expect(request.user).toContain(
      `Age: ${calculateAge(BIRTH_DATE, new Date())}`,
    );
    expect(request.user).toContain("Sex: FEMALE");
    expect(request.system + request.user).not.toContain("1990");
  });

  it("generates without mentioning a skipped sex", async () => {
    const { token } = await makeReadyUser();
    generateWorkoutPlan.mockResolvedValue(validResult());

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.OK);
    const [request] = generateWorkoutPlan.mock.calls[0];
    expect(request.system + request.user).not.toMatch(/\bsex\b/i);
  });

  it("returns 503 GENERATION_FAILED when every attempt is invalid", async () => {
    const { token, email } = await makeReadyUser();
    generateWorkoutPlan.mockResolvedValue(invalidResult());

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.SERVICE_UNAVAILABLE);
    expect(res.body.code).toBe("GENERATION_FAILED");
    expect(JSON.stringify(res.body)).not.toContain("handstand");

    const user = await prisma.user.findFirstOrThrow({ where: { email } });
    const row = await prisma.workoutGeneration.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(row.status).toBe("FAILED");
    expect(row.attempts).toBe(3);
  });

  it("returns 428 for each missing prerequisite without calling the LLM", async () => {
    const fresh = await registerFresh();

    const first = await postGenerateWorkoutPlan(app, GOAL, fresh.token);
    expect(first.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(first.body.code).toBe("PROFILE_INCOMPLETE");

    await completeProfile(fresh.token);
    const noBirthDate = await postGenerateWorkoutPlan(app, GOAL, fresh.token);
    expect(noBirthDate.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(noBirthDate.body.code).toBe("BIRTH_DATE_REQUIRED");

    await patchMyProfile(app, { birthDate: BIRTH_DATE }, fresh.token);
    const second = await postGenerateWorkoutPlan(app, GOAL, fresh.token);
    expect(second.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(second.body.code).toBe("BODY_METRICS_REQUIRED");

    await postMyBodyMetrics(app, { heightCm: 180 }, fresh.token);
    const heightOnly = await postGenerateWorkoutPlan(app, GOAL, fresh.token);
    expect(heightOnly.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(heightOnly.body.code).toBe("BODY_METRICS_REQUIRED");

    await postMyBodyMetrics(app, { weightKg: 75 }, fresh.token);
    const third = await postGenerateWorkoutPlan(app, GOAL, fresh.token);
    expect(third.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(third.body.code).toBe("AI_CONSENT_REQUIRED");

    expect(generateWorkoutPlan).not.toHaveBeenCalled();
  });

  it("refuses after consent is withdrawn, keeps saved plans, and works after a new consent", async () => {
    const { token } = await makeReadyUser();
    generateWorkoutPlan.mockResolvedValue(validResult());
    const preview = (await postGenerateWorkoutPlan(app, GOAL, token)).body.data;
    const [{ exerciseId }] = preview.exercises;
    const saved = await createWorkoutPlan(app, token, {
      name: preview.name,
      generationId: preview.generationId,
      exercises: [{ exerciseId, sets: 3, reps: 10, restSecs: 90 }],
    });
    expect(saved.status).toBe(StatusCodes.CREATED);
    generateWorkoutPlan.mockClear();

    await deleteMyAiConsent(app, token);
    const refused = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(refused.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(refused.body.code).toBe("AI_CONSENT_REQUIRED");
    expect(generateWorkoutPlan).not.toHaveBeenCalled();
    const plan = await getWorkoutPlan(app, token, saved.body.data.id);
    expect(plan.status).toBe(StatusCodes.OK);
    expect(plan.body.data.aiModel).toBe(MODEL);

    await postMyAiConsent(app, { version: AI_CONSENT_VERSION }, token);
    const allowed = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(allowed.status).toBe(StatusCodes.OK);
    expect(generateWorkoutPlan).toHaveBeenCalledTimes(1);
  });

  it("stops retrying when consent is withdrawn during a generation", async () => {
    const { token, email } = await makeReadyUser();
    generateWorkoutPlan.mockImplementation(async () => {
      await deleteMyAiConsent(app, token);
      return invalidResult();
    });

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.PRECONDITION_REQUIRED);
    expect(res.body.code).toBe("AI_CONSENT_REQUIRED");
    expect(generateWorkoutPlan).toHaveBeenCalledTimes(1);
    const row = await prisma.workoutGeneration.findFirstOrThrow({
      where: { user: { email } },
    });
    expect(row).toMatchObject({
      status: "FAILED",
      errorCode: "AI_CONSENT_REQUIRED",
      attempts: 1,
    });
  });

  it("returns 429 DAILY_LIMIT_REACHED once the cap is used", async () => {
    const { token, email } = await makeReadyUser();
    const user = await prisma.user.findFirstOrThrow({ where: { email } });
    await prisma.workoutGeneration.createMany({
      data: Array.from({ length: 10 }, () => ({
        userId: user.id,
        status: "FAILED" as const,
        goalText: "old",
        promptVersion: "workout-plan-v1",
      })),
    });

    const res = await postGenerateWorkoutPlan(app, GOAL, token);

    expect(res.status).toBe(StatusCodes.TOO_MANY_REQUESTS);
    expect(res.body.code).toBe("DAILY_LIMIT_REACHED");
    expect(generateWorkoutPlan).not.toHaveBeenCalled();
  });

  it("lets only one of two concurrent requests take the last generation of the day", async () => {
    const { token, email } = await makeReadyUser();
    const user = await prisma.user.findFirstOrThrow({ where: { email } });
    await seedGenerations(user.id, env.aiGeneration.dailyCap - 1);
    generateWorkoutPlan.mockResolvedValue(validResult());

    const responses = await Promise.all(
      await generateTwiceAtOnce(user.id, token),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([StatusCodes.OK, StatusCodes.TOO_MANY_REQUESTS]);
    expect(generateWorkoutPlan).toHaveBeenCalledTimes(1);
    await expect(
      prisma.workoutGeneration.count({ where: { userId: user.id } }),
    ).resolves.toBe(env.aiGeneration.dailyCap);
  });

  it("lets only one of two concurrent requests start a generation", async () => {
    const { token, email } = await makeReadyUser();
    const user = await prisma.user.findFirstOrThrow({ where: { email } });
    let finishLlm: (result: ReturnType<typeof validResult>) => void = () => {};
    generateWorkoutPlan.mockReturnValue(
      new Promise((resolve) => {
        finishLlm = resolve;
      }),
    );

    const requests = await generateTwiceAtOnce(user.id, token);
    const rejected = await Promise.race(requests);
    expect(rejected.status).toBe(StatusCodes.CONFLICT);
    expect(rejected.body.code).toBe("GENERATION_IN_PROGRESS");

    finishLlm(validResult());
    const responses = await Promise.all(requests);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([StatusCodes.OK, StatusCodes.CONFLICT]);
    expect(generateWorkoutPlan).toHaveBeenCalledTimes(1);
    await expect(
      prisma.workoutGeneration.count({ where: { userId: user.id } }),
    ).resolves.toBe(1);
  });

  it("rejects an empty goalText with 400 and a missing token with 401", async () => {
    const { token } = await registerFresh();

    const bad = await postGenerateWorkoutPlan(app, { goalText: "" }, token);
    expect(bad.status).toBe(StatusCodes.BAD_REQUEST);

    const noAuth = await postGenerateWorkoutPlan(app, GOAL);
    expect(noAuth.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it("saves a preview with provenance and rejects reuse", async () => {
    const { token } = await makeReadyUser();
    generateWorkoutPlan.mockResolvedValue(validResult());
    const preview = (await postGenerateWorkoutPlan(app, GOAL, token)).body.data;

    const body = {
      name: preview.name,
      generationId: preview.generationId,
      exercises: preview.exercises.map(
        (e: {
          exerciseId: number;
          sets: number;
          reps: number | null;
          durationSecs: number | null;
          restSecs: number;
        }) => ({
          exerciseId: e.exerciseId,
          sets: e.sets,
          reps: e.reps ?? undefined,
          durationSecs: e.durationSecs ?? undefined,
          restSecs: e.restSecs,
        }),
      ),
    };

    const saved = await createWorkoutPlan(app, token, body);
    expect(saved.status).toBe(StatusCodes.CREATED);
    expect(saved.body.data.aiModel).toBe(MODEL);
    expect(saved.body.data.generationId).toBe(preview.generationId);

    const detail = await getWorkoutPlan(app, token, saved.body.data.id);
    expect(detail.body.data.aiModel).toBe(MODEL);

    const again = await createWorkoutPlan(app, token, body);
    expect(again.status).toBe(StatusCodes.CONFLICT);
    expect(again.body.code).toBe("GENERATION_ALREADY_SAVED");

    const other = await registerFresh();
    const foreign = await createWorkoutPlan(app, other.token, body);
    expect(foreign.status).toBe(StatusCodes.NOT_FOUND);
  });
});
