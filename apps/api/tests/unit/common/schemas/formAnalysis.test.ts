import {
  formAnalysisResponseSchema,
  recordedSetSummarySchema,
} from "@repo/common";

const base = {
  recordedSetId: 1,
  workoutPlanId: 2,
  openWorkoutRunId: null,
  setNumber: 1,
  exerciseCode: "push_up",
  exerciseDisplayName: "Push-up",
  analyzedAt: "2026-11-08T12:00:00.000Z",
};

const scored = {
  ...base,
  outcome: "SCORED" as const,
  band: "GOOD" as const,
  repCount: 8,
  summary: "Solid set.",
  dimensions: [
    { dimension: "ROM" as const, band: "GOOD" as const, isAssessed: true },
    { dimension: "CORE" as const, band: "FAIR" as const, isAssessed: true },
    { dimension: "SYMMETRY" as const, band: null, isAssessed: false },
  ],
  positives: [{ text: "Good depth", repNumbers: [1, 2] }],
  corrections: [
    {
      code: "HIPS_SAG",
      title: "Hips sag",
      cue: "Squeeze glutes",
      detail: "Hips dropped",
      severity: "MEDIUM" as const,
      repNumbers: [3],
    },
  ],
};

describe("formAnalysisResponseSchema", () => {
  it("parses SCORED and UNTRACKABLE results", () => {
    expect(formAnalysisResponseSchema.safeParse(scored).success).toBe(true);
    expect(
      formAnalysisResponseSchema.safeParse({
        ...base,
        outcome: "UNTRACKABLE",
        reasons: ["TOO_FAR"],
        advice: ["Move closer"],
      }).success,
    ).toBe(true);
  });

  it("accepts an UNTRACKABLE result with no known reasons", () => {
    expect(
      formAnalysisResponseSchema.safeParse({
        ...base,
        outcome: "UNTRACKABLE",
        reasons: [],
        advice: ["Try again"],
      }).success,
    ).toBe(true);
  });

  it("strips a formScore field", () => {
    const parsed = formAnalysisResponseSchema.parse({
      ...scored,
      formScore: 80,
    });
    expect(parsed).not.toHaveProperty("formScore");
  });

  it("rejects 3 corrections and 0 positives", () => {
    const correction = scored.corrections[0];
    expect(
      formAnalysisResponseSchema.safeParse({
        ...scored,
        corrections: [correction, correction, correction],
      }).success,
    ).toBe(false);
    expect(
      formAnalysisResponseSchema.safeParse({ ...scored, positives: [] })
        .success,
    ).toBe(false);
  });
});

describe("recordedSetSummarySchema", () => {
  it("parses a set that is still processing", () => {
    expect(
      recordedSetSummarySchema.safeParse({
        recordedSetId: 1,
        workoutPlanId: 2,
        workoutRunId: null,
        setNumber: 1,
        exerciseCode: "squat",
        exerciseDisplayName: "Squat",
        performedAt: "2026-11-08T12:00:00.000Z",
        processingStatus: "PROCESSING",
        analysisStage: "QUEUED",
        analysisStageProgress: 0,
        failureReason: null,
        bullmqJobId: "job-1",
        outcome: null,
        band: null,
      }).success,
    ).toBe(true);
  });
});
