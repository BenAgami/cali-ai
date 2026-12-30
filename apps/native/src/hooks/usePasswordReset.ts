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
import { usePendingAction } from "@src/hooks/usePendingAction";
import { useStayOnScreen } from "@src/hooks/useStayOnScreen";
import {
  toEmailCodeErrors,
  type EmailCodeErrors,
} from "@src/utils/emailCodeErrors";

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

type ResetAction = "send" | "save";

/** The screen that the reset was started from. */
export type PasswordResetOrigin = "login" | "settings";

const useResetRequest = () => {
  const { pendingAction, runAction } = usePendingAction<ResetAction>();
  const [errors, setErrors] = useState<EmailCodeErrors>({});

  const run = (
    action: ResetAction,
    request: () => Promise<void>,
    toErrors = toEmailCodeErrors,
  ) =>
    runAction(action, async () => {
      setErrors({});
      try {
        await request();
      } catch (err) {
        setErrors(toErrors(err));
      }
    });

  return {
    errors,
    clearErrors: () => setErrors({}),
    pendingAction,
    isBusy: pendingAction !== null,
    run,
  };
};

type PasswordResetRequestOptions = {
  origin?: PasswordResetOrigin;
  /** Runs just before the second step opens. */
  onNextStep?: () => void;
};

/** The first step: asks for a code, then opens the second step. */
export const usePasswordResetRequest = ({
  origin = "login",
  onNextStep,
}: PasswordResetRequestOptions = {}) => {
  const { errors, clearErrors, isBusy, run } = useResetRequest();
  useStayOnScreen({ isActive: isBusy });

  const openNextStep = (params: {
    email: string;
    hasExistingCode?: "true";
  }) => {
    onNextStep?.();
    router.push({
      pathname: "/reset-password",
      params: { ...params, ...(origin === "settings" && { origin }) },
    });
  };

  const handleRequestCode = ({ email }: RequestPasswordResetValues) =>
    run("send", async () => {
      await authApi.requestPasswordReset({ email });
      openNextStep({ email });
    });

  /** Sends nothing, so it works even when no more codes can be requested. */
  const handleUseExistingCode = ({ email }: RequestPasswordResetValues) =>
    openNextStep({ email, hasExistingCode: "true" });

  return {
    message: errors.message,
    clearErrors,
    isBusy,
    handleRequestCode,
    handleUseExistingCode,
  };
};

/**
 * The second step. The API never says that a code wasn't sent, so the countdown
 * is what stops the user from resending during its cooldown.
 */
export const usePasswordReset = (
  email: string,
  hasExistingCode: boolean,
  origin: PasswordResetOrigin,
) => {
  const { startSession } = useAuth();
  const { errors, clearErrors, pendingAction, isBusy, run } = useResetRequest();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );
  const [isChanged, setIsChanged] = useState(false);

  const isMaybeChanged = useRef(false);
  const hasLeft = useRef(false);

  useEffect(() => {
    if (!hasExistingCode) start();
  }, [hasExistingCode, start]);

  const handleBack = () => {
    if (origin === "login") {
      router.dismissTo("/forgot-password");
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  };

  const handleContinue = () => {
    if (hasLeft.current) return;
    hasLeft.current = true;
    if (origin === "settings") {
      handleBack();
      return;
    }
    // Otherwise, going back would return to the sign-in screens.
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
  };

  useStayOnScreen({
    isActive: isBusy || isChanged,
    onBackPress: isChanged ? handleContinue : undefined,
  });

  const handleResendCode = (clearCode: () => void) =>
    run("send", async () => {
      await authApi.requestPasswordReset({ email });
      clearCode();
      start();
    });

  const toResetErrors = (err: unknown): EmailCodeErrors => {
    if (err instanceof ApiError && err.status === NO_RESPONSE_STATUS) {
      isMaybeChanged.current = true;
    }
    return isMaybeChanged.current && isExpectedAfterChange(err)
      ? { message: PASSWORD_MAYBE_CHANGED_MESSAGE }
      : toEmailCodeErrors(err);
  };

  const handleResetPassword = (values: NewPasswordValues) =>
    run(
      "save",
      async () => {
        const session = await authApi.confirmPasswordReset({
          ...values,
          email,
        });
        isMaybeChanged.current = true;
        await startSession(session);
        setIsChanged(true);
      },
      toResetErrors,
    );

  return {
    errors,
    clearErrors,
    isBusy,
    isSaving: pendingAction === "save",
    isChanged,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    handleResendCode,
    handleResetPassword,
    handleBack,
    handleContinue,
  };
};
