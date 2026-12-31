import { useState } from "react";
import { router } from "expo-router";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import { userApi } from "@src/api";
import { DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE } from "@src/constants/accountDeletionMessages";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";
import { useAuth } from "@src/context/AuthContext";
import { usePendingAction } from "@src/hooks/usePendingAction";
import type { FormMessage } from "@src/types/form";
import {
  hasCode,
  hasStatus,
  isOutcomeUnknownAfter,
} from "@src/utils/apiErrors";

/** Asks someone below the minimum age to check the date, then deletes. */
export const useUnderageDeletion = () => {
  const { endSession } = useAuth();
  const { pendingAction, runAction } = usePendingAction<"delete">();
  /** The refused date. Null while there is nothing to ask. */
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [isOutcomeUnknown, setIsOutcomeUnknown] = useState(false);

  const ask = (refusedBirthDate: string) => {
    setMessage(null);
    setBirthDate(refusedBirthDate);
  };

  const cancel = () => setBirthDate(null);

  const confirm = () =>
    runAction("delete", async () => {
      if (birthDate === null) return;
      setMessage(null);
      try {
        await userApi.deleteUnderageAccount({ birthDate });
      } catch (err) {
        if (hasCode(err, API_ERROR_CODES.ACCOUNT_DELETION_CODE_REQUIRED)) {
          setBirthDate(null);
          router.push("/confirm-account-deletion");
          return;
        }
        // After an answer that never arrived, a 401 means it was deleted.
        const isAlreadyDeleted =
          isOutcomeUnknown && hasStatus(err, StatusCodes.UNAUTHORIZED);
        if (!isAlreadyDeleted) {
          if (isOutcomeUnknownAfter(err)) setIsOutcomeUnknown(true);
          setMessage(
            isOutcomeUnknownAfter(err)
              ? DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE
              : { text: GENERIC_ERROR_MESSAGE, tone: "error" },
          );
          return;
        }
      }
      await endSession({ shouldCancelReminders: true });
    });

  return {
    birthDate,
    message,
    isDeleting: pendingAction !== null,
    ask,
    cancel,
    confirm,
  };
};
