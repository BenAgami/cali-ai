import { getPrismaClient, ProcessingStatus } from "@repo/db";
import type { CreateRecordedSetValues } from "@repo/common";

import { BadRequestError, NotFoundError } from "../errors";

import { normalizeString } from "../utils/normalizeString";
import {
  isPrismaKnownRequestError,
  PrismaErrorCode,
} from "../utils/prismaErrorCodes";
import { lookAheadTake, paginate } from "../utils/pagination";
import { parseOptionalDate } from "../utils/parseDate";
import { getUserIdByUuid } from "../utils/getUserIdByUuid";

import workoutPlanService from "./workoutPlanService";

const RECORDED_SET_EXERCISE_INCLUDE = {
  exercise: {
    select: {
      code: true,
      displayName: true,
      exerciseType: true,
    },
  },
} as const;

type ListRecordedSetsInput = {
  userUuid: string;
  limit: number;
  offset: number;
  exerciseCode?: string;
  processingStatus?: ProcessingStatus;
};

export class RecordedSetService {
  private get prisma() {
    return getPrismaClient();
  }

  private async getExerciseByCode(code: string) {
    const exercise = await this.prisma.exercise.findFirst({
      where: { code, isActive: true },
      select: {
        id: true,
        code: true,
        displayName: true,
        exerciseType: true,
      },
    });

    if (!exercise) {
      throw new NotFoundError("Exercise not found");
    }

    return exercise;
  }

  private async assertWorkoutPlanContainsExercise(
    userId: number,
    workoutPlanId: number,
    exerciseCode: string,
  ) {
    const workoutPlan = await this.prisma.workoutPlan.findFirst({
      where: { id: workoutPlanId, userId },
      select: {
        id: true,
        exercises: { select: { exercise: { select: { code: true } } } },
      },
    });

    if (!workoutPlan) {
      throw new NotFoundError("Workout not found");
    }

    if (
      !workoutPlan.exercises.some((we) => we.exercise.code === exerciseCode)
    ) {
      throw new BadRequestError("Exercise is not part of this workout");
    }
  }

  async createRecordedSet(userUuid: string, data: CreateRecordedSetValues) {
    const userId = await getUserIdByUuid(this.prisma, userUuid);

    const exerciseCode = normalizeString(data.exerciseCode);
    const exercise = await this.getExerciseByCode(exerciseCode);

    if (data.workoutPlanId !== undefined) {
      await this.assertWorkoutPlanContainsExercise(
        userId,
        data.workoutPlanId,
        exercise.code,
      );
      if (data.workoutRunId !== undefined) {
        await workoutPlanService.assertOpenWorkoutRun(
          userId,
          data.workoutPlanId,
          data.workoutRunId,
        );
      }
    }

    const performedAt = parseOptionalDate(data.performedAt, "performedAt");
    const clientRequestId = data.clientRequestId ?? null;

    try {
      const recordedSet = await this.prisma.recordedSet.create({
        data: {
          userId,
          exerciseId: exercise.id,
          workoutPlanId: data.workoutPlanId ?? null,
          workoutRunId: data.workoutRunId ?? null,
          setNumber: data.setNumber ?? null,
          notes: data.notes,
          performedAt,
          clientRequestId,
          processingStatus: ProcessingStatus.PENDING,
        },
        include: RECORDED_SET_EXERCISE_INCLUDE,
      });

      return { recordedSet, isCreated: true };
    } catch (error) {
      if (
        clientRequestId === null ||
        !isPrismaKnownRequestError(error) ||
        error.code !== PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw error;
      }

      const existing = await this.prisma.recordedSet.findUnique({
        where: { userId_clientRequestId: { userId, clientRequestId } },
        include: RECORDED_SET_EXERCISE_INCLUDE,
      });
      if (!existing) throw error;

      return { recordedSet: existing, isCreated: false };
    }
  }

  async listRecordedSets(input: ListRecordedSetsInput) {
    const { userUuid, limit, offset, exerciseCode, processingStatus } = input;
    const userId = await getUserIdByUuid(this.prisma, userUuid);
    const normalizedExerciseCode = exerciseCode
      ? normalizeString(exerciseCode)
      : undefined;

    const recordedSets = await this.prisma.recordedSet.findMany({
      where: {
        userId,
        ...(normalizedExerciseCode
          ? { exercise: { code: normalizedExerciseCode } }
          : {}),
        ...(processingStatus ? { processingStatus } : {}),
      },
      orderBy: [{ performedAt: "desc" }, { id: "desc" }],
      skip: offset,
      take: lookAheadTake(limit),
      include: {
        ...RECORDED_SET_EXERCISE_INCLUDE,
        analysisResult: {
          select: {
            outcome: true,
            analyzedAt: true,
            summaryFeedback: true,
          },
        },
      },
    });

    return paginate(recordedSets, limit, offset);
  }
}

export default new RecordedSetService();
