import { AI_CONSENT_VERSION } from "../schemas/aiConsent";
import type { ExperienceLevel } from "../schemas/user";

export const AI_PREREQUISITE_CODES = [
  "PROFILE_INCOMPLETE",
  "BIRTH_DATE_REQUIRED",
  "BODY_METRICS_REQUIRED",
  "AI_CONSENT_REQUIRED",
] as const;
export type AiPrerequisiteCode = (typeof AI_PREREQUISITE_CODES)[number];

export type AiPrerequisiteInput = {
  experienceLevel: ExperienceLevel | null;
  hasActiveGoal: boolean;
  hasBirthDate: boolean;
  hasHeightAndWeight: boolean;
  aiConsentVersion: string | null;
};

/** False when it was withdrawn, or given for an older version of the notice. */
export const hasCurrentAiConsent = (aiConsentVersion: string | null): boolean =>
  aiConsentVersion === AI_CONSENT_VERSION;

export const getMissingAiPrerequisites = (
  input: AiPrerequisiteInput,
): AiPrerequisiteCode[] => {
  const missing: AiPrerequisiteCode[] = [];
  if (input.experienceLevel === null || !input.hasActiveGoal) {
    missing.push("PROFILE_INCOMPLETE");
  }
  if (!input.hasBirthDate) missing.push("BIRTH_DATE_REQUIRED");
  if (!input.hasHeightAndWeight) missing.push("BODY_METRICS_REQUIRED");
  if (!hasCurrentAiConsent(input.aiConsentVersion)) {
    missing.push("AI_CONSENT_REQUIRED");
  }
  return missing;
};
