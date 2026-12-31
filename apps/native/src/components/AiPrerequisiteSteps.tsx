import React from "react";
import { router } from "expo-router";

import AiBirthDatePrerequisite from "@src/components/AiBirthDatePrerequisite";
import AiBodyMetricsPrerequisite from "@src/components/AiBodyMetricsPrerequisite";
import AiConsentNotice from "@src/components/AiConsentNotice";
import AiProfilePrerequisite from "@src/components/AiProfilePrerequisite";
import type { AiPrerequisiteStepsState } from "@src/hooks/useAiPrerequisiteSteps";

interface AiPrerequisiteStepsProps {
  prerequisites: AiPrerequisiteStepsState;
}

/** Renders the next missing prerequisite, or nothing once all are done. */
const AiPrerequisiteSteps: React.FC<AiPrerequisiteStepsProps> = ({
  prerequisites,
}) => {
  if (prerequisites.step === "PROFILE_INCOMPLETE") {
    return (
      <AiProfilePrerequisite
        experienceLevel={prerequisites.experienceLevel}
        goalTitle={prerequisites.goalTitle}
        goalType={prerequisites.goalType}
        onChangeLevel={prerequisites.setExperienceLevel}
        onChangeGoalTitle={prerequisites.setGoalTitle}
        onChangeGoalType={prerequisites.setGoalType}
        onSave={prerequisites.saveProfilePrerequisite}
        isSaving={prerequisites.isSavingProfile}
        error={prerequisites.profileError}
      />
    );
  }

  if (prerequisites.step === "BIRTH_DATE_REQUIRED") {
    return (
      <AiBirthDatePrerequisite onContinue={() => router.push("/about-you")} />
    );
  }

  if (prerequisites.step === "BODY_METRICS_REQUIRED") {
    return (
      <AiBodyMetricsPrerequisite
        form={prerequisites.bodyMetricsForm}
        onSave={prerequisites.saveBodyMetrics}
        isSaving={prerequisites.isSavingBodyMetrics}
        error={prerequisites.bodyMetricsError}
      />
    );
  }

  if (prerequisites.step === "AI_CONSENT_REQUIRED") {
    return (
      <AiConsentNotice
        onAccept={prerequisites.acceptConsent}
        isAccepting={prerequisites.isAcceptingConsent}
      />
    );
  }

  return null;
};

export default AiPrerequisiteSteps;
