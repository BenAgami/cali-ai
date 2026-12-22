import { z } from "zod";

import {
  ANALYSIS_OUTCOMES,
  FORM_BANDS,
  FORM_DIMENSIONS,
  UNTRACKABLE_REASONS,
} from "../constants/form";
import { ANALYSIS_STAGES, PROCESSING_STATUSES } from "./analysis";
import { paginatedSchema } from "./pagination";

const repNumbersSchema = z.array(z.number().int().min(1));

export const formPositiveSchema = z.object({
  text: z.string(),
  repNumbers: repNumbersSchema,
});

export const formCorrectionSchema = z.object({
  code: z.string(),
  title: z.string(),
  cue: z.string(),
  detail: z.string(),
  severity: z.enum(["LOW", "MEDIUM", "HIGH"]),
  repNumbers: repNumbersSchema,
});

export const formDimensionResultSchema = z.object({
  dimension: z.enum(FORM_DIMENSIONS),
  band: z.enum(FORM_BANDS).nullable(),
  isAssessed: z.boolean(),
});

const analysisBase = {
  recordedSetId: z.number().int(),
  workoutPlanId: z.number().int().nullable(),
  openWorkoutRunId: z.number().int().nullable(),
  setNumber: z.number().int().nullable(),
  exerciseCode: z.string(),
  exerciseDisplayName: z.string(),
  analyzedAt: z.string(),
};

export const formAnalysisResponseSchema = z.discriminatedUnion("outcome", [
  z.object({
    ...analysisBase,
    outcome: z.literal("SCORED"),
    band: z.enum(FORM_BANDS),
    repCount: z.number().int().min(0),
    summary: z.string(),
    dimensions: z.array(formDimensionResultSchema).length(3),
    positives: z.array(formPositiveSchema).min(1),
    corrections: z.array(formCorrectionSchema).max(2),
  }),
  z.object({
    ...analysisBase,
    outcome: z.literal("UNTRACKABLE"),
    reasons: z.array(z.enum(UNTRACKABLE_REASONS)),
    advice: z.array(z.string()).min(1),
  }),
]);
export type FormAnalysisResponse = z.infer<typeof formAnalysisResponseSchema>;

export const recordedSetSummarySchema = z.object({
  recordedSetId: z.number().int(),
  workoutPlanId: z.number().int(),
  workoutRunId: z.number().int().nullable(),
  setNumber: z.number().int().nullable(),
  exerciseCode: z.string(),
  exerciseDisplayName: z.string(),
  performedAt: z.string(),
  processingStatus: z.enum(PROCESSING_STATUSES),
  analysisStage: z.enum(ANALYSIS_STAGES).nullable(),
  analysisStageProgress: z.number().nullable(),
  failureReason: z.string().nullable(),
  bullmqJobId: z.string().nullable(),
  outcome: z.enum(ANALYSIS_OUTCOMES).nullable(),
  band: z.enum(FORM_BANDS).nullable(),
});
export type RecordedSetSummary = z.infer<typeof recordedSetSummarySchema>;

export const recordedSetPageSchema = paginatedSchema(recordedSetSummarySchema);
export type RecordedSetPage = z.infer<typeof recordedSetPageSchema>;
