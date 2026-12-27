import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import type { getPrismaClient } from "@repo/db";

import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import { registerVerifiedUser } from "../helpers/requestSender/authRequests";
import { createExercise } from "../helpers/db/exerciseHelper";
import { deleteWorkoutPlan } from "../helpers/requestSender/workoutPlansRequests";
import { createWorkoutPlanFixture } from "../helpers/db/workoutPlanHelper";
import { RegisterUserBuilder } from "../builders/registerUserBuilder";

describe("DELETE /api/workout-plans/:id", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  it("should delete the workout and cascade workout_exercises", async () => {
    const registerUserDto = new RegisterUserBuilder().build();
    const registerRes = await registerVerifiedUser(app, registerUserDto);
    const token = registerRes.body.data.token;
    const dbUser = await prisma.user.findUnique({
      where: { email: registerUserDto.email!.toLowerCase() },
      select: { id: true },
    });

    const ex1 = await createExercise(prisma);
    const ex2 = await createExercise(prisma);

    const workoutPlan = await createWorkoutPlanFixture(prisma, {
      userId: dbUser!.id,
      name: "To Delete",
      exercises: [
        { exerciseId: ex1.id, position: 0 },
        { exerciseId: ex2.id, position: 1 },
      ],
    });

    const response = await deleteWorkoutPlan(app, token, workoutPlan.id);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);

    const deletedWorkoutPlan = await prisma.workoutPlan.findUnique({
      where: { id: workoutPlan.id },
    });
    expect(deletedWorkoutPlan).toBeNull();

    const exerciseCount = await prisma.workoutExercise.count({
      where: { workoutPlanId: workoutPlan.id },
    });
    expect(exerciseCount).toBe(0);
  });

  it("should delete a workout that has runs and keep the runs and their sets", async () => {
    const registerUserDto = new RegisterUserBuilder().build();
    const registerRes = await registerVerifiedUser(app, registerUserDto);
    const token = registerRes.body.data.token;
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { email: registerUserDto.email!.toLowerCase() },
      select: { id: true },
    });
    const exercise = await createExercise(prisma);
    const workoutPlan = await createWorkoutPlanFixture(prisma, {
      userId: dbUser.id,
      name: "Started",
      exercises: [{ exerciseId: exercise.id, position: 0 }],
    });
    const run = await prisma.workoutRun.create({
      data: { userId: dbUser.id, workoutPlanId: workoutPlan.id },
    });
    const recordedSet = await prisma.recordedSet.create({
      data: {
        userId: dbUser.id,
        exerciseId: exercise.id,
        workoutPlanId: workoutPlan.id,
        workoutRunId: run.id,
      },
    });

    const response = await deleteWorkoutPlan(app, token, workoutPlan.id);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    const keptRun = await prisma.workoutRun.findUniqueOrThrow({
      where: { id: run.id },
    });
    expect(keptRun.workoutPlanId).toBeNull();
    const kept = await prisma.recordedSet.findUniqueOrThrow({
      where: { id: recordedSet.id },
    });
    expect(kept.workoutPlanId).toBeNull();
    expect(kept.workoutRunId).toBe(run.id);
  });

  it("should return 404 for another user's workout", async () => {
    const userADto = new RegisterUserBuilder().build();
    await registerVerifiedUser(app, userADto);
    const dbUserA = await prisma.user.findUnique({
      where: { email: userADto.email!.toLowerCase() },
      select: { id: true },
    });

    const userBDto = new RegisterUserBuilder().build();
    const userBRes = await registerVerifiedUser(app, userBDto);
    const tokenB = userBRes.body.data.token;

    const exercise = await createExercise(prisma);
    const workoutPlan = await createWorkoutPlanFixture(prisma, {
      userId: dbUserA!.id,
      name: "User A Workout",
      exercises: [{ exerciseId: exercise.id, position: 0 }],
    });

    const response = await deleteWorkoutPlan(app, tokenB, workoutPlan.id);

    expect(response.status).toBe(StatusCodes.NOT_FOUND);
  });

  it("should return 404 for non-existent id", async () => {
    const registerUserDto = new RegisterUserBuilder().build();
    const registerRes = await registerVerifiedUser(app, registerUserDto);
    const token = registerRes.body.data.token;

    const response = await deleteWorkoutPlan(app, token, 999999);

    expect(response.status).toBe(StatusCodes.NOT_FOUND);
  });

  it("should return 401 without auth token", async () => {
    const response = await deleteWorkoutPlan(app, undefined, 1);

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
  });
});
