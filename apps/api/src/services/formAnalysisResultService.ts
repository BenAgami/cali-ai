import type { Prisma } from "@repo/db";

import {
  FEEDBACK_TEMPLATE_VERSION,
  type FormFeedback,
} from "../metrics/composeFeedback";
import type {
  ScoredFormMetrics,
  UntrackableFormMetrics,
} from "../metrics/types";
import {
  storedRawFeedbackSchema,
  storedScoreBreakdownSchema,
} from "../utils/storedAnalysis";

const POSITIVE_TITLE = "What went well";

/**
 * Saves an analysis result and its findings. Call only as the `write` callback
 * of `analysisStateService.completeRunWithResult`, which runs it only while
 * this job still owns the recorded set, so retried or replaced jobs save nothing.
 */
export class FormAnalysisResultService {
  async saveScored(
    tx: Prisma.TransactionClient,
    recordedSetId: number,
    metrics: ScoredFormMetrics,
    feedback: FormFeedback,
  ): Promise<void> {
    const scoreBreakdown = storedScoreBreakdownSchema.parse(metrics.dimensions);
    const rawFeedback = storedRawFeedbackSchema.parse({
      metricsVersion: metrics.metricsVersion,
      rubricVersion: metrics.rubricVersion,
      templateVersion: FEEDBACK_TEMPLATE_VERSION,
      repCount: metrics.repCount,
      droppedRepCount: metrics.droppedRepCount,
      reps: metrics.reps,
    });

    const positives = feedback.positives.map((positive, index) => ({
      findingType: "POSITIVE" as const,
      severity: "LOW" as const,
      title: POSITIVE_TITLE,
      description: positive.text,
      repNumbers: positive.repNumbers,
      sortOrder: index,
    }));

    const corrections = feedback.corrections.map((correction, index) => {
      const firstRep = metrics.reps.find(
        (rep) => rep.repNumber === correction.repNumbers[0],
      );
      return {
        findingType: "CORRECTION" as const,
        severity: correction.severity,
        code: correction.tag,
        title: correction.title,
        description: correction.detail,
        correction: correction.cue,
        repNumbers: correction.repNumbers,
        startSec: firstRep?.startSec ?? null,
        endSec: firstRep?.endSec ?? null,
        sortOrder: index,
      };
    });

    const data = {
      outcome: "SCORED" as const,
      formScore: metrics.overallScore,
      scoreBreakdown,
      summaryFeedback: feedback.summary,
      rawFeedback: rawFeedback as Prisma.InputJsonObject,
      untrackableReasons: [],
      analyzedAt: new Date(),
    };
    const result = await tx.analysisResult.upsert({
      where: { recordedSetId },
      create: { recordedSetId, ...data },
      update: data,
      select: { id: true },
    });

    await tx.analysisFinding.deleteMany({
      where: { analysisResultId: result.id },
    });
    await tx.analysisFinding.createMany({
      data: [...positives, ...corrections].map((finding) => ({
        analysisResultId: result.id,
        ...finding,
      })),
    });
  }

  async saveUntrackable(
    tx: Prisma.TransactionClient,
    recordedSetId: number,
    metrics: UntrackableFormMetrics,
  ): Promise<void> {
    const rawFeedback = storedRawFeedbackSchema.parse({
      metricsVersion: metrics.metricsVersion,
      rubricVersion: metrics.rubricVersion,
      templateVersion: null,
      repCount: 0,
      droppedRepCount: 0,
      reps: [],
    });

    const data = {
      outcome: "UNTRACKABLE" as const,
      formScore: null,
      scoreBreakdown: {},
      summaryFeedback: null,
      rawFeedback: rawFeedback as Prisma.InputJsonObject,
      untrackableReasons: metrics.reasons,
      analyzedAt: new Date(),
    };
    const result = await tx.analysisResult.upsert({
      where: { recordedSetId },
      create: { recordedSetId, ...data },
      update: data,
      select: { id: true },
    });

    await tx.analysisFinding.deleteMany({
      where: { analysisResultId: result.id },
    });
  }
}

export default new FormAnalysisResultService();
