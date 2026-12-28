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
import { toEmailCodeErrorMessage } from "@src/utils/emailCodeErrors";
import { toEmailCodeInput } from "@src/utils/toEmailCodeInput";

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof ApiError && error.code === code;

type VerifyEmailParams = { returnTo?: string; isNewUser?: string };

export const useEmailVerification = () => {
  const params = useLocalSearchParams<VerifyEmailParams>();
  const isNewUser = params.isNewUser === "true";
  const returnTo = params.returnTo?.startsWith("/") ? params.returnTo : "/";

  const { startSession, markEmailVerified } = useAuth();
  const { data: profile } = useProfile();
  const { secondsLeft, isRunning, start } = useCountdown(
    RESEND_COOLDOWN_SECONDS,
  );

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [hasSentCode, setHasSentCode] = useState(isNewUser);

  useEffect(() => {
    if (isNewUser) start();
  }, [isNewUser, start]);

  const hasLeft = useRef(false);

  const leave = useCallback(() => {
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
  }, [isNewUser, returnTo]);

  /** The email was verified on another device, so only the tokens are old. */
  const continueAsVerified = useCallback(async () => {
    await refreshSession();
    markEmailVerified();
    leave();
  }, [markEmailVerified, leave]);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setError(null);
      setIsBusy(true);
      try {
        await action().catch(async (err: unknown) => {
          if (!hasCode(err, API_ERROR_CODES.EMAIL_ALREADY_VERIFIED)) throw err;
          await continueAsVerified();
        });
      } catch (err) {
        if (hasCode(err, API_ERROR_CODES.EMAIL_CODE_COOLDOWN)) {
          setHasSentCode(true);
          start();
        }
        setError(toEmailCodeErrorMessage(err));
      } finally {
        setIsBusy(false);
      }
    },
    [continueAsVerified, start],
  );

  const isVerifiedElsewhere = profile?.isEmailVerified === true;
  // Only while focused, so it can't replace the delete screen opened on top.
  useFocusEffect(
    useCallback(() => {
      if (isVerifiedElsewhere) void run(continueAsVerified);
    }, [isVerifiedElsewhere, run, continueAsVerified]),
  );

  const handleCodeChange = (text: string) => {
    setCode(toEmailCodeInput(text));
    setError(null);
  };

  const handleConfirm = () =>
    run(async () => {
      const session = await authApi.confirmEmail({ code });
      await startSession(session);
      leave();
    });

  const handleSendCode = () =>
    run(async () => {
      await authApi.sendEmailVerificationCode();
      setCode("");
      setHasSentCode(true);
      start();
    });

  const handleChangeEmail = (values: ChangeEmailValues) =>
    run(async () => {
      const { isCodeSent } = await authApi.changeUnverifiedEmail(values);
      await queryClient.invalidateQueries({ queryKey: userKeys.me() });
      setCode("");
      setIsEditingEmail(false);
      setHasSentCode(isCodeSent);
      if (isCodeSent) start();
      else setError(CODE_NOT_SENT_MESSAGE);
    });

  const toggleEmailForm = () => {
    setError(null);
    setIsEditingEmail((isEditing) => !isEditing);
  };

  return {
    email: profile?.email,
    code,
    error,
    isBusy,
    isEditingEmail,
    hasSentCode,
    secondsUntilResend: isRunning ? secondsLeft : 0,
    canConfirm: code.length === EMAIL_CODE_LENGTH && !isBusy,
    canSendCode: !isRunning && !isBusy,
    handleCodeChange,
    handleConfirm,
    handleSendCode,
    handleChangeEmail,
    toggleEmailForm,
  };
};
