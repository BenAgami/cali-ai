import {
  getMissingAiPrerequisites,
  hasHeightAndWeight,
  type AiPrerequisiteCode,
  type UserProfile,
} from "@repo/common";

/** Missing AI prerequisites for a profile; empty while it hasn't loaded. */
export const getMissingProfilePrerequisites = (
  profile: UserProfile | undefined,
): AiPrerequisiteCode[] =>
  profile
    ? getMissingAiPrerequisites({
        experienceLevel: profile.experienceLevel,
        hasActiveGoal: profile.goals.length > 0,
        hasBirthDate: profile.birthDate !== null,
        hasHeightAndWeight: hasHeightAndWeight(profile.bodyMetric),
        aiConsentVersion: profile.aiConsentVersion,
      })
    : [];
