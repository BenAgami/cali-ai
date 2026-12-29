import { useRef, useState } from "react";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES, EMAIL_CODE_LENGTH } from "@repo/common";

import { ApiError, NO_RESPONSE_STATUS, userApi } from "@src/api";
import {
  DELETE_ACCOUNT_UNAVAILABLE_MESSAGE,
  DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE,
} from "@src/constants/accountDeletionMessages";
import { RESEND_COOLDOWN_SECONDS } from "@src/constants/emailCode";
import { useAuth } from "@src/context/AuthContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useCountdown } from "@src/hooks/useCountdown";
import { toEmailCodeErrorMessage } from "@src/utils/emailCodeErrors";
import { toEmailCodeInput } from "@src/utils/toEmailCodeInput";

const hasStatus = (error: unknown, status: number): boolean =>
  error instanceof ApiError && error.status === status;

const toDeletionErrorMessage = (error: unknown): string => {
  if (hasStatus(error, NO_RESPONSE_STATUS)) {
    return DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE;
  }
  if (hasStatus(error, StatusCodes.SERVICE_UNAVAILABLE)) {
    return DELETE_ACCOUNT_UNAVAILABLE_MESSAGE;
  }
  return toEmailCodeErrorMessage(error);
};

export const useDeleteAccount = () => {
  const { endSession } = useAuth();
  const { data: profile } = useProfile();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"send" | "delete" | null>(
    null,
  );
  const [hasSentCode, setHasSentCode] = useState(false);
  const isOutcomeUnknown = useRef(false);

  const isBusy = pendingAction !== null;

  /**
   * After a deletion whose answer never arrived, a 401 on the next request
   * means that the account is already gone.
   */
  const run = async (
    action: "send" | "delete",
    request: () => Promise<void>,
    onError: (err: unknown) => void,
  ) => {
    setError(null);
    setPendingAction(action);
    try {
      await request();
    } catch (err) {
      if (
        isOutcomeUnknown.current &&
        hasStatus(err, StatusCodes.UNAUTHORIZED)
      ) {
        await endSession({
          shouldCancelReminders: true,
          shouldForgetSignIn: true,
        });
        return;
      }
      onError(err);
    }
    setPendingAction(null);
  };

  const showCodeStep = () => {
    setHasSentCode(true);
    start();
  };

  const handleCodeChange = (text: string) => {
    setCode(toEmailCodeInput(text));
    setError(null);
  };

  const handleSendCode = () =>
    run(
      "send",
      async () => {
        await userApi.sendDeletionCode();
        setCode("");
        showCodeStep();
      },
      (err) => {
        const errorCode = err instanceof ApiError ? err.code : undefined;
        if (errorCode === API_ERROR_CODES.EMAIL_CODE_COOLDOWN) showCodeStep();
        if (errorCode === API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED) {
          setHasSentCode(true);
        }
        setError(toEmailCodeErrorMessage(err));
      },
    );

  const handleDelete = () =>
    run(
      "delete",
      async () => {
        await userApi.deleteAccount({ code });
        await endSession({
          shouldCancelReminders: true,
          shouldForgetSignIn: true,
        });
      },
      (err) => {
        if (hasStatus(err, NO_RESPONSE_STATUS)) isOutcomeUnknown.current = true;
        setError(toDeletionErrorMessage(err));
      },
    );

  return {
    address: profile?.email ?? "your email address",
    canChangeEmail: profile?.isEmailVerified === false,
    code,
    error,
    isBusy,
    isSending: pendingAction === "send",
    isDeleting: pendingAction === "delete",
    hasSentCode,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    canSendCode: !isRunning && !isBusy,
    canDelete: code.length === EMAIL_CODE_LENGTH && !isBusy,
    handleCodeChange,
    handleSendCode,
    handleDelete,
  };
};
