import {
  AI_CONSENT_VERSION,
  getMissingAiPrerequisites,
  hasHeightAndWeight,
} from "@repo/common";

describe("getMissingAiPrerequisites", () => {
  it.for([
    ["no record", null, ["BODY_METRICS_REQUIRED"]],
    [
      "only a height",
      { heightCm: 180, weightKg: null },
      ["BODY_METRICS_REQUIRED"],
    ],
    [
      "only a weight",
      { heightCm: null, weightKg: 75 },
      ["BODY_METRICS_REQUIRED"],
    ],
    ["both values", { heightCm: 180, weightKg: 75 }, []],
  ] as const)("with %s", ([_label, bodyMetric, expected]) => {
    expect(
      getMissingAiPrerequisites({
        experienceLevel: "BEGINNER",
        hasActiveGoal: true,
        hasHeightAndWeight: hasHeightAndWeight(bodyMetric),
        aiConsentVersion: AI_CONSENT_VERSION,
      }),
    ).toEqual(expected);
  });
});
