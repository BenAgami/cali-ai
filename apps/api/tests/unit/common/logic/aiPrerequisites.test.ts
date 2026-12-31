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
        hasBirthDate: true,
        hasHeightAndWeight: hasHeightAndWeight(bodyMetric),
        aiConsentVersion: AI_CONSENT_VERSION,
      }),
    ).toEqual(expected);
  });

  it("lists everything a new user is missing, in the order it is asked", () => {
    expect(
      getMissingAiPrerequisites({
        experienceLevel: null,
        hasActiveGoal: false,
        hasBirthDate: false,
        hasHeightAndWeight: false,
        aiConsentVersion: null,
      }),
    ).toEqual([
      "PROFILE_INCOMPLETE",
      "BIRTH_DATE_REQUIRED",
      "BODY_METRICS_REQUIRED",
      "AI_CONSENT_REQUIRED",
    ]);
  });
});
