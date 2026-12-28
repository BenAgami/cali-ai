import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";

import {
  API_ERROR_CODES,
  confirmPasswordResetSchema,
  type ConfirmPasswordResetValues,
  type RequestPasswordResetValues,
} from "@repo/common";

import { ApiError, authApi, NO_RESPONSE_STATUS } from "@src/api";
import { RESEND_COOLDOWN_SECONDS } from "@src/constants/emailCode";
import { PASSWORD_MAYBE_CHANGED_MESSAGE } from "@src/constants/emailVerificationMessages";
import { useAuth } from "@src/context/AuthContext";
import { useCountdown } from "@src/hooks/useCountdown";
import { toEmailCodeErrorMessage } from "@src/utils/emailCodeErrors";

/** The email comes from the previous screen, so the form doesn't ask for it. */
export const newPasswordSchema = confirmPasswordResetSchema.omit({
  email: true,
});
export type NewPasswordValues = Omit<ConfirmPasswordResetValues, "email">;

/** Errors that a retry gets when the first try did change the password. */
const isExpectedAfterChange = (error: unknown): boolean =>
  !(error instanceof ApiError) ||
  error.status === NO_RESPONSE_STATUS ||
  error.code === API_ERROR_CODES.INVALID_EMAIL_CODE ||
  error.code === API_ERROR_CODES.PASSWORD_UNCHANGED;

const useRequest = () => {
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const run = async (
    action: () => Promise<void>,
    toErrorMessage = toEmailCodeErrorMessage,
  ) => {
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setIsBusy(false);
    }
  };

  return { error, isBusy, run };
};

/** The first step: asks for a code, then opens the second step. */
export const usePasswordResetRequest = () => {
  const { error, isBusy, run } = useRequest();

  const handleRequestCode = ({ email }: RequestPasswordResetValues) =>
    run(async () => {
      await authApi.requestPasswordReset({ email });
      router.push({ pathname: "/reset-password", params: { email } });
    });

  /** Sends nothing, so it works even when no more codes can be requested. */
  const handleUseExistingCode = ({ email }: RequestPasswordResetValues) =>
    router.push({
      pathname: "/reset-password",
      params: { email, hasExistingCode: "true" },
    });

  return { error, isBusy, handleRequestCode, handleUseExistingCode };
};

/**
 * The second step. The API never says that a code wasn't sent, so the countdown
 * is what stops the user from resending during its cooldown.
 */
export const usePasswordReset = (email: string, hasExistingCode: boolean) => {
  const { startSession } = useAuth();
  const { error, isBusy, run } = useRequest();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );

  const isMaybeChanged = useRef(false);

  useEffect(() => {
    if (!hasExistingCode) start();
  }, [hasExistingCode, start]);

  const handleResendCode = (clearCode: () => void) =>
    run(async () => {
      await authApi.requestPasswordReset({ email });
      clearCode();
      start();
    });

  const toResetErrorMessage = (err: unknown): string => {
    if (err instanceof ApiError && err.status === NO_RESPONSE_STATUS) {
      isMaybeChanged.current = true;
    }
    return isMaybeChanged.current && isExpectedAfterChange(err)
      ? PASSWORD_MAYBE_CHANGED_MESSAGE
      : toEmailCodeErrorMessage(err);
  };

  const handleResetPassword = (values: NewPasswordValues) =>
    run(async () => {
      const session = await authApi.confirmPasswordReset({ ...values, email });
      isMaybeChanged.current = true;
      await startSession(session);
      router.replace("/");
    }, toResetErrorMessage);

  return {
    error,
    isBusy,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    canResendCode: !isRunning && !isBusy,
    handleResendCode,
    handleResetPassword,
  };
};
