import { z } from "zod";

export type LlmErrorCode =
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "INVALID_OUTPUT"
  | "REFUSAL"
  | "UNAVAILABLE";

export class LlmError extends Error {
  constructor(
    readonly code: LlmErrorCode,
    message: string = code,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "LlmError";
  }
}

export type LlmEffort = "low" | "medium" | "high";

// The API ignores min/max, so ranges are re-validated server-side.
export const buildPlanOutputSchema = (codes: [string, ...string[]]) =>
  z.object({
    name: z.string(),
    note: z.string().nullable(),
    exercises: z.array(
      z.object({
        exerciseCode: z.enum(codes),
        sets: z.number().int(),
        reps: z.number().int().nullable(),
        durationSecs: z.number().int().nullable(),
        restSecs: z.number().int(),
      }),
    ),
  });

export type WorkoutPlanDraft = z.infer<
  ReturnType<typeof buildPlanOutputSchema>
>;

export type WorkoutPlanRequest = {
  model: string;
  effort: LlmEffort;
  maxTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  system: string;
  user: string;
  exerciseCodes: [string, ...string[]];
};

export type WorkoutPlanResult = {
  plan: WorkoutPlanDraft;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
};

export interface LlmProvider {
  generateWorkoutPlan(request: WorkoutPlanRequest): Promise<WorkoutPlanResult>;
}
