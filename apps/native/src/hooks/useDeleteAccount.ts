import { useState } from "react";
import { Linking } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES, EMAIL_CODE_LENGTH } from "@repo/common";

import { ApiError, NO_RESPONSE_STATUS, userApi } from "@src/api";
import {
  DELETE_ACCOUNT_UNAVAILABLE_MESSAGE,
  DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE,
} from "@src/constants/accountDeletionMessages";
import { RESEND_COOLDOWN_SECONDS } from "@src/constants/emailCode";
import { SUPPORT_EMAIL } from "@src/constants/support";
import { useAuth } from "@src/context/AuthContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useCountdown } from "@src/hooks/useCountdown";
import { usePendingAction } from "@src/hooks/usePendingAction";
import { useStayOnScreen } from "@src/hooks/useStayOnScreen";
import {
  toEmailCodeErrors,
  type EmailCodeErrors,
} from "@src/utils/emailCodeErrors";

/** The screen that Delete account was opened from. */
export type DeleteAccountOrigin = "settings" | "verify-email";

type DeleteAccountAction = "send" | "delete";

const hasStatus = (error: unknown, ...statuses: number[]): boolean =>
  error instanceof ApiError && statuses.includes(error.status);

/** A proxy that gives up on the API doesn't know what the API did. */
const isOutcomeUnknownAfter = (error: unknown): boolean =>
  hasStatus(
    error,
    NO_RESPONSE_STATUS,
    StatusCodes.BAD_GATEWAY,
    StatusCodes.GATEWAY_TIMEOUT,
  );

const toDeletionErrors = (error: unknown): EmailCodeErrors => {
  if (isOutcomeUnknownAfter(error)) {
    return { message: DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE };
  }
  if (hasStatus(error, StatusCodes.SERVICE_UNAVAILABLE)) {
    return { message: DELETE_ACCOUNT_UNAVAILABLE_MESSAGE };
  }
  return toEmailCodeErrors(error);
};

export const useDeleteAccount = (origin: DeleteAccountOrigin) => {
  const verifyEmailParams = useLocalSearchParams<{
    returnTo?: string;
    isNewUser?: string;
  }>();
  const { endSession } = useAuth();
  const { data: profile } = useProfile();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );
  const { pendingAction, runAction } = usePendingAction<DeleteAccountAction>();
  const isBusy = pendingAction !== null;
  useStayOnScreen({ isActive: isBusy });

  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<EmailCodeErrors>({});
  const [hasSentCode, setHasSentCode] = useState(false);
  const [isOutcomeUnknown, setIsOutcomeUnknown] = useState(false);
  const [hasMailAppFailed, setHasMailAppFailed] = useState(false);

  const endDeletedSession = async () => {
    // Otherwise, going back would return to the verify email screen.
    if (origin === "verify-email" && router.canDismiss()) router.dismissAll();
    await endSession({ shouldCancelReminders: true });
  };

  /**
   * After a deletion whose answer never arrived, a 401 on the next request
   * means that the account is already gone.
   */
  const run = (
    action: DeleteAccountAction,
    request: () => Promise<void>,
    onError: (err: unknown) => void,
  ) =>
    runAction(action, async () => {
      setErrors({});
      try {
        await request();
      } catch (err) {
        if (isOutcomeUnknown && hasStatus(err, StatusCodes.UNAUTHORIZED)) {
          await endDeletedSession();
          return;
        }
        onError(err);
      }
    });

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    setErrors({});
  };

  const handleSendCode = () =>
    run(
      "send",
      async () => {
        await userApi.sendDeletionCode();
        setCode("");
        setHasSentCode(true);
        start();
      },
      (err) => {
        const nextErrors = toEmailCodeErrors(err);
        const isOnCooldown =
          err instanceof ApiError &&
          err.code === API_ERROR_CODES.EMAIL_CODE_COOLDOWN;
        if (isOnCooldown) start();
        // An earlier code may still work, so the user needs the code input.
        if (isOnCooldown || nextErrors.isDailyLimitReached) {
          setHasSentCode(true);
        }
        setErrors(nextErrors);
      },
    );

  const handleDelete = () =>
    run(
      "delete",
      async () => {
        await userApi.deleteAccount({ code });
        await endDeletedSession();
      },
      (err) => {
        if (isOutcomeUnknownAfter(err)) setIsOutcomeUnknown(true);
        setErrors(toDeletionErrors(err));
      },
    );

  const handleKeepAccount = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const handleChangeEmail = () =>
    router.dismissTo({
      pathname: "/verify-email",
      params: { ...verifyEmailParams, shouldChangeEmail: "true" },
    });

  const contactSupport = () => {
    Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() =>
      setHasMailAppFailed(true),
    );
  };

  const secondsUntilResend = isRunning ? secondsLeft : 0;
  const isCodeOverdue = hasSentCode && secondsUntilResend === 0;
  const hasFailed = hasSentCode
    ? errors.message?.tone === "error"
    : errors.message !== undefined;

  return {
    step: hasSentCode ? ("code" as const) : ("intro" as const),
    email: profile?.email,
    code,
    errors,
    pendingAction,
    isBusy,
    isCodeComplete: code.length === EMAIL_CODE_LENGTH,
    secondsUntilResend,
    canChangeEmail:
      origin === "verify-email" && profile?.isEmailVerified !== true,
    canHaveReminders: origin === "settings",
    canContactSupport: isCodeOverdue || hasFailed,
    isOutcomeUnknown,
    hasMailAppFailed,
    handleCodeChange,
    handleSendCode,
    handleDelete,
    handleKeepAccount,
    handleChangeEmail,
    contactSupport,
  };
};
