import { AI_CONSENT_VERSION } from "../schemas/aiConsent";
import type { ExperienceLevel } from "../schemas/user";

export const AI_PREREQUISITE_CODES = [
  "PROFILE_INCOMPLETE",
  "BODY_METRICS_REQUIRED",
  "AI_CONSENT_REQUIRED",
] as const;
export type AiPrerequisiteCode = (typeof AI_PREREQUISITE_CODES)[number];

export type AiPrerequisiteInput = {
  experienceLevel: ExperienceLevel | null;
  hasActiveGoal: boolean;
  hasBodyMetric: boolean;
  aiConsentVersion: string | null;
};

export const getMissingAiPrerequisites = (
  input: AiPrerequisiteInput,
): AiPrerequisiteCode[] => {
  const missing: AiPrerequisiteCode[] = [];
  if (input.experienceLevel === null || !input.hasActiveGoal) {
    missing.push("PROFILE_INCOMPLETE");
  }
  if (!input.hasBodyMetric) missing.push("BODY_METRICS_REQUIRED");
  if (input.aiConsentVersion !== AI_CONSENT_VERSION) {
    missing.push("AI_CONSENT_REQUIRED");
  }
  return missing;
};
