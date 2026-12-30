import { useState } from "react";

import { hasCurrentAiConsent } from "@repo/common";

import { ApiError, NO_RESPONSE_STATUS } from "@src/api";
import {
  AI_CHANGE_FAILED_MESSAGE,
  AI_CHANGE_UNCONFIRMED_MESSAGE,
} from "@src/constants/aiMessages";
import {
  useAcceptAiConsent,
  useWithdrawAiConsent,
} from "@src/hooks/mutations/useAiConsent";
import { useProfile } from "@src/hooks/queries/useProfile";
import type { FormMessage } from "@src/types/form";

export type AiWorkoutsChoice = "on" | "off";

const toMessage = (error: Error | null): FormMessage | null => {
  if (!error) return null;
  return error instanceof ApiError && error.status === NO_RESPONSE_STATUS
    ? AI_CHANGE_UNCONFIRMED_MESSAGE
    : AI_CHANGE_FAILED_MESSAGE;
};

/** AI workouts are on while the user's consent is current. */
export const useAiWorkoutsSetting = () => {
  const { data: profile, isFetching, isError, refetch } = useProfile();
  const turnOn = useAcceptAiConsent();
  const turnOff = useWithdrawAiConsent();
  /** The choice that a sheet asks the user to confirm. */
  const [pendingChoice, setPendingChoice] = useState<AiWorkoutsChoice | null>(
    null,
  );

  // After a failed load, the cached profile may hold an outdated choice.
  const choice: AiWorkoutsChoice | null =
    profile && !isError
      ? hasCurrentAiConsent(profile.aiConsentVersion)
        ? "on"
        : "off"
      : null;

  // Only the profile closes the sheet, so an unsaved choice never looks saved.
  if (pendingChoice !== null && pendingChoice === choice) {
    setPendingChoice(null);
  }

  const askToConfirm = (newChoice: AiWorkoutsChoice) => {
    turnOn.reset();
    turnOff.reset();
    setPendingChoice(newChoice);
  };

  const cancel = () => {
    setPendingChoice(null);
    // A lost answer leaves the saved choice unknown.
    if (turnOn.isError || turnOff.isError) void refetch();
  };

  return {
    choice,
    isLoading: choice === null && isFetching,
    hasLoadFailed: isError && !isFetching,
    reload: () => void refetch(),
    pendingChoice,
    askToConfirm,
    cancel,
    turnOn: () => turnOn.mutate(),
    turnOff: () => turnOff.mutate(),
    isSaving: turnOn.isPending || turnOff.isPending,
    turnOnMessage: toMessage(turnOn.error),
    turnOffMessage: toMessage(turnOff.error),
  };
};
