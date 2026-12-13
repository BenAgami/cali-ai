import {
  bandFromScore,
  buildUntrackableAdvice,
  formAnalysisResponseSchema,
  recordedSetPageSchema,
  isFormAnalysisExercise,
  FORM_DIMENSIONS,
  UNTRACKABLE_REASONS,
  type FormAnalysisResponse,
  type RecordedSetPage,
  type RecordedSetsQuery,
  type UntrackableReason,
} from "@repo/common";
import { getPrismaClient, ProcessingStatus } from "@repo/db";

import { ConflictError, InternalError, NotFoundError } from "../errors";
import type { PreviousSet } from "../metrics/composeFeedback";
import { getUserIdByUuid } from "../utils/getUserIdByUuid";
import { lookAheadTake, paginate } from "../utils/pagination";
import {
  storedRawFeedbackSchema,
  storedRepTagsSchema,
  storedScoreBreakdownSchema,
} from "../utils/storedAnalysis";

const isUntrackableReason = (value: string): value is UntrackableReason =>
  (UNTRACKABLE_REASONS as readonly string[]).includes(value);

/**
 * Read side of form analysis: maps stored rows to the shared response shapes.
 * `formScore` is deliberately never copied into a response (FORM-04).
 */
export class AnalysisResultQueryService {
  private get prisma() {
    return getPrismaClient();
  }

  async getRecordedSetAnalysis(
    userUuid: string,
    recordedSetId: number,
  ): Promise<FormAnalysisResponse> {
    const userId = await getUserIdByUuid(this.prisma, userUuid);

    const recordedSet = await this.prisma.recordedSet.findFirst({
      where: { id: recordedSetId, userId },
      select: {
        id: true,
        workoutPlanId: true,
        setNumber: true,
        processingStatus: true,
        workoutRun: { select: { id: true, completedAt: true } },
        exercise: { select: { code: true, displayName: true } },
        analysisResult: {
          select: {
            outcome: true,
            formScore: true,
            scoreBreakdown: true,
            summaryFeedback: true,
            rawFeedback: true,
            untrackableReasons: true,
            analyzedAt: true,
            findings: {
              orderBy: [{ findingType: "asc" }, { sortOrder: "asc" }],
              select: {
                findingType: true,
                severity: true,
                code: true,
                title: true,
                description: true,
                correction: true,
                repNumbers: true,
              },
            },
          },
        },
      },
    });

    if (!recordedSet) {
      throw new NotFoundError("Recorded set not found");
    }

    const result = recordedSet.analysisResult;
    if (
      recordedSet.processingStatus !== ProcessingStatus.COMPLETED ||
      !result
    ) {
      throw new ConflictError(
        "Analysis is not ready yet",
        "ANALYSIS_NOT_READY",
      );
    }

    const exerciseCode = recordedSet.exercise.code;
    const base = {
      recordedSetId: recordedSet.id,
      workoutPlanId: recordedSet.workoutPlanId,
      openWorkoutRunId:
        recordedSet.workoutRun?.completedAt === null
          ? recordedSet.workoutRun.id
          : null,
      setNumber: recordedSet.setNumber,
      exerciseCode,
      exerciseDisplayName: recordedSet.exercise.displayName,
      analyzedAt: result.analyzedAt.toISOString(),
    };

    if (result.outcome === "UNTRACKABLE") {
      if (!isFormAnalysisExercise(exerciseCode)) {
        throw new InternalError("Stored analysis is not readable");
      }
      const reasons = result.untrackableReasons.filter(isUntrackableReason);
      return this.validated({
        ...base,
        outcome: "UNTRACKABLE",
        reasons,
        advice: buildUntrackableAdvice(reasons, exerciseCode),
      });
    }

    const breakdown = storedScoreBreakdownSchema.safeParse(
      result.scoreBreakdown,
    );
    const rawFeedback = storedRawFeedbackSchema.safeParse(result.rawFeedback);
    if (
      !breakdown.success ||
      !rawFeedback.success ||
      result.formScore === null
    ) {
      throw new InternalError("Stored analysis is not readable");
    }

    const { findings } = result;

    return this.validated({
      ...base,
      outcome: "SCORED",
      band: bandFromScore(result.formScore),
      repCount: rawFeedback.data.repCount,
      summary: result.summaryFeedback ?? "",
      dimensions: FORM_DIMENSIONS.map((dimension) => {
        const { score, isAssessed } = breakdown.data[dimension];
        return {
          dimension,
          band: isAssessed && score !== null ? bandFromScore(score) : null,
          isAssessed,
        };
      }),
      positives: findings
        .filter((finding) => finding.findingType === "POSITIVE")
        .map((finding) => ({
          text: finding.description,
          repNumbers: finding.repNumbers,
        })),
      corrections: findings
        .filter((finding) => finding.findingType === "CORRECTION")
        .map((finding) => ({
          code: finding.code ?? "",
          title: finding.title,
          cue: finding.correction ?? "",
          detail: finding.description,
          severity: finding.severity,
          repNumbers: finding.repNumbers,
        })),
    });
  }

  async listRecordedSets(
    userUuid: string,
    workoutPlanId: number,
    query: RecordedSetsQuery,
  ): Promise<RecordedSetPage> {
    const userId = await getUserIdByUuid(this.prisma, userUuid);

    const workoutPlan = await this.prisma.workoutPlan.findFirst({
      where: { id: workoutPlanId, userId },
      select: { id: true },
    });
    if (!workoutPlan) {
      throw new NotFoundError("Workout not found");
    }

    const recordedSets = await this.prisma.recordedSet.findMany({
      where: {
        workoutPlanId,
        userId,
        workoutRunId: query.workoutRunId,
        processingStatus: { not: ProcessingStatus.PENDING },
      },
      orderBy: [{ performedAt: "desc" }, { id: "desc" }],
      skip: query.offset,
      take: lookAheadTake(query.limit),
      select: {
        id: true,
        workoutPlanId: true,
        workoutRunId: true,
        setNumber: true,
        performedAt: true,
        processingStatus: true,
        analysisStage: true,
        analysisStageProgress: true,
        failureReason: true,
        bullmqJobId: true,
        exercise: { select: { code: true, displayName: true } },
        analysisResult: { select: { outcome: true, formScore: true } },
      },
    });

    const mapped = recordedSets.map((recordedSet) => {
      const result = recordedSet.analysisResult;
      return {
        recordedSetId: recordedSet.id,
        workoutPlanId: recordedSet.workoutPlanId,
        workoutRunId: recordedSet.workoutRunId,
        setNumber: recordedSet.setNumber,
        exerciseCode: recordedSet.exercise.code,
        exerciseDisplayName: recordedSet.exercise.displayName,
        performedAt: recordedSet.performedAt.toISOString(),
        processingStatus: recordedSet.processingStatus,
        analysisStage: recordedSet.analysisStage,
        analysisStageProgress: recordedSet.analysisStageProgress,
        failureReason: recordedSet.failureReason,
        bullmqJobId: recordedSet.bullmqJobId,
        outcome: result?.outcome ?? null,
        band:
          result?.outcome === "SCORED" && result.formScore !== null
            ? bandFromScore(result.formScore)
            : null,
      };
    });

    const parsed = recordedSetPageSchema.safeParse(
      paginate(mapped, query.limit, query.offset),
    );
    if (!parsed.success) {
      throw new InternalError("Recorded sets are not readable");
    }
    return parsed.data;
  }

  /**
   * Per-tag rep counts of the user's most recent earlier scored set of the
   * same exercise, for the feedback's comparison with last time. Null when
   * there is none, or when it was scored under another rubric version, whose
   * thresholds make the counts incomparable.
   */
  async getPreviousSet(input: {
    recordedSetId: number;
    userId: number;
    exerciseId: number;
    performedAt: Date;
    rubricVersion: string;
  }): Promise<PreviousSet | null> {
    const previous = await this.prisma.analysisResult.findFirst({
      where: {
        outcome: "SCORED",
        recordedSet: {
          id: { not: input.recordedSetId },
          userId: input.userId,
          exerciseId: input.exerciseId,
          performedAt: { lt: input.performedAt },
        },
      },
      orderBy: { recordedSet: { performedAt: "desc" } },
      select: { rawFeedback: true },
    });
    if (!previous) return null;

    const rawFeedback = storedRawFeedbackSchema.safeParse(previous.rawFeedback);
    const reps = storedRepTagsSchema.safeParse(
      rawFeedback.success ? rawFeedback.data.reps : null,
    );
    if (
      !rawFeedback.success ||
      !reps.success ||
      rawFeedback.data.rubricVersion !== input.rubricVersion
    ) {
      return null;
    }

    const tagCounts: Record<string, number> = {};
    for (const rep of reps.data) {
      for (const tag of new Set(rep.tags.map((t) => t.tag))) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      }
    }
    return { repCount: reps.data.length, tagCounts };
  }

  /** Parsing strips anything extra and guarantees the shared shape. */
  private validated(candidate: unknown): FormAnalysisResponse {
    const parsed = formAnalysisResponseSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new InternalError("Stored analysis is not readable");
    }
    return parsed.data;
  }
}

export default new AnalysisResultQueryService();
