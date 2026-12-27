import { useEffect, useState } from "react";
import { router } from "expo-router";

import {
  confirmPasswordResetSchema,
  type ConfirmPasswordResetValues,
  type RequestPasswordResetValues,
} from "@repo/common";

import { authApi } from "@src/api";
import { RESEND_COOLDOWN_SECONDS } from "@src/constants/emailCode";
import { useAuth } from "@src/context/AuthContext";
import { useCountdown } from "@src/hooks/useCountdown";
import { toEmailCodeErrorMessage } from "@src/utils/emailCodeErrors";

/** The email comes from the previous screen, so the form doesn't ask for it. */
export const newPasswordSchema = confirmPasswordResetSchema.omit({
  email: true,
});
export type NewPasswordValues = Omit<ConfirmPasswordResetValues, "email">;

const useRequest = () => {
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (err) {
      setError(toEmailCodeErrorMessage(err));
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

  return { error, isBusy, handleRequestCode };
};

/**
 * The second step. The API never says that a code wasn't sent, so the countdown
 * is what stops the user from resending during its cooldown.
 */
export const usePasswordReset = (email: string) => {
  const { startSession } = useAuth();
  const { error, isBusy, run } = useRequest();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );

  useEffect(() => start(), [start]);

  const handleResendCode = (clearCode: () => void) =>
    run(async () => {
      await authApi.requestPasswordReset({ email });
      clearCode();
      start();
    });

  const handleResetPassword = (values: NewPasswordValues) =>
    run(async () => {
      const session = await authApi.confirmPasswordReset({ ...values, email });
      await startSession(session);
      router.replace("/");
    });

  return {
    error,
    isBusy,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    canResendCode: !isRunning && !isBusy,
    handleResendCode,
    handleResetPassword,
  };
};
