import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";

import {
  API_ERROR_CODES,
  EMAIL_CODE_LENGTH,
  type ChangeEmailValues,
} from "@repo/common";

import { ApiError, authApi, userKeys } from "@src/api";
import { refreshSession } from "@src/api/client";
import { queryClient } from "@src/api/queryClient";
import { RESEND_COOLDOWN_SECONDS } from "@src/constants/emailCode";
import { CODE_NOT_SENT_MESSAGE } from "@src/constants/emailVerificationMessages";
import { useAuth } from "@src/context/AuthContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useCountdown } from "@src/hooks/useCountdown";
import { usePendingAction } from "@src/hooks/usePendingAction";
import { useStayOnScreen } from "@src/hooks/useStayOnScreen";
import {
  toEmailCodeErrors,
  type EmailCodeErrors,
} from "@src/utils/emailCodeErrors";

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof ApiError && error.code === code;

type VerifyEmailParams = {
  returnTo?: string;
  isNewUser?: string;
  /** Opens the form to change the email, from the delete screen. */
  shouldChangeEmail?: string;
};
type VerifyEmailStep = "send" | "code" | "change";
type VerifyEmailAction = "confirm" | "send" | "change" | "refresh";

export const useEmailVerification = () => {
  const params = useLocalSearchParams<VerifyEmailParams>();
  const isNewUser = params.isNewUser === "true";
  const shouldChangeEmail = params.shouldChangeEmail === "true";
  const returnTo = params.returnTo?.startsWith("/") ? params.returnTo : "/";

  const { startSession, markEmailVerified } = useAuth();
  const { data: profile } = useProfile();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );
  const { pendingAction, runAction } = usePendingAction<VerifyEmailAction>();
  const isBusy = pendingAction !== null;

  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<EmailCodeErrors>({});
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [hasSentCode, setHasSentCode] = useState(isNewUser);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (isNewUser) start();
  }, [isNewUser, start]);

  const hasLeft = useRef(false);

  const handleContinue = () => {
    if (hasLeft.current) return;
    hasLeft.current = true;
    if (isNewUser) {
      router.replace({
        pathname: "/onboarding-body-metrics",
        params: { returnTo },
      });
      return;
    }
    router.replace(returnTo);
  };

  useStayOnScreen({
    isActive: isBusy || isVerified,
    onBackPress: isVerified ? handleContinue : undefined,
    canSwipeBack: false,
  });

  /** The email was verified on another device, so only the tokens are old. */
  const continueAsVerified = useCallback(async () => {
    await refreshSession();
    markEmailVerified();
    setIsVerified(true);
  }, [markEmailVerified]);

  const run = useCallback(
    (action: VerifyEmailAction, request: () => Promise<void>) =>
      runAction(action, async () => {
        setErrors({});
        try {
          await request().catch(async (err: unknown) => {
            if (!hasCode(err, API_ERROR_CODES.EMAIL_ALREADY_VERIFIED)) {
              throw err;
            }
            await continueAsVerified();
          });
        } catch (err) {
          const nextErrors = toEmailCodeErrors(err);
          const isOnCooldown = hasCode(
            err,
            API_ERROR_CODES.EMAIL_CODE_COOLDOWN,
          );
          if (isOnCooldown) start();
          // An earlier code may still work, so the user needs the code input.
          if (isOnCooldown || nextErrors.isDailyLimitReached) {
            setHasSentCode(true);
          }
          setErrors(nextErrors);
        }
      }),
    [runAction, continueAsVerified, start],
  );

  /** One try per visit, so a refresh that keeps failing can't loop. */
  const hasTriedRefresh = useRef(false);
  useFocusEffect(
    useCallback(() => {
      hasTriedRefresh.current = false;
    }, []),
  );

  const shouldRefresh =
    profile?.isEmailVerified === true && !isVerified && !isBusy;
  // Only while focused, so it can't replace the delete screen opened on top.
  useFocusEffect(
    useCallback(() => {
      if (!shouldRefresh || hasTriedRefresh.current) return;
      hasTriedRefresh.current = true;
      void run("refresh", continueAsVerified);
    }, [shouldRefresh, run, continueAsVerified]),
  );

  const clearErrors = () => setErrors({});

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    clearErrors();
  };

  const handleConfirm = () =>
    run("confirm", async () => {
      await startSession(await authApi.confirmEmail({ code }));
      setIsVerified(true);
    });

  const handleSendCode = () =>
    run("send", async () => {
      await authApi.sendEmailVerificationCode();
      setCode("");
      setHasSentCode(true);
      start();
    });

  const handleChangeEmail = (values: ChangeEmailValues) =>
    run("change", async () => {
      const { isCodeSent } = await authApi.changeUnverifiedEmail(values);
      await queryClient.invalidateQueries({ queryKey: userKeys.me() });
      setCode("");
      setIsEditingEmail(false);
      setHasSentCode(isCodeSent);
      if (isCodeSent) start();
      else setErrors({ message: CODE_NOT_SENT_MESSAGE });
    });

  const setEmailFormOpen = (isOpen: boolean) => {
    clearErrors();
    setIsEditingEmail(isOpen);
  };

  useEffect(() => {
    if (!shouldChangeEmail) return;
    setErrors({});
    setIsEditingEmail(true);
    // Otherwise, the link would work only once.
    router.setParams({ shouldChangeEmail: undefined });
  }, [shouldChangeEmail]);

  const openDeleteAccount = () =>
    router.push({
      pathname: "/delete-unverified-account",
      params: { returnTo, ...(isNewUser && { isNewUser: "true" }) },
    });

  const codeStep: VerifyEmailStep = hasSentCode ? "code" : "send";
  const step: VerifyEmailStep = isEditingEmail ? "change" : codeStep;

  return {
    step,
    email: profile?.email,
    code,
    errors,
    pendingAction,
    isBusy,
    isNewUser,
    isVerified,
    isCodeComplete: code.length === EMAIL_CODE_LENGTH,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    clearErrors,
    handleCodeChange,
    handleConfirm,
    handleSendCode,
    handleChangeEmail,
    openEmailForm: () => setEmailFormOpen(true),
    closeEmailForm: () => setEmailFormOpen(false),
    openDeleteAccount,
    handleContinue,
  };
};
