import { useCallback, useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StatusCodes } from "http-status-codes";

import {
  API_ERROR_CODES,
  EMAIL_CODE_LENGTH,
  type ChangeEmailValues,
} from "@repo/common";

import { ApiError, authApi, userKeys } from "@src/api";
import { refreshSession } from "@src/api/client";
import { queryClient } from "@src/api/queryClient";
import {
  CODE_COOLDOWN_MESSAGE,
  CODE_DAILY_LIMIT_MESSAGE,
  CODE_NOT_SENT_MESSAGE,
  EMAIL_TAKEN_MESSAGE,
  INVALID_CODE_MESSAGE,
} from "@src/constants/emailVerificationMessages";
import {
  GENERIC_ERROR_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
} from "@src/constants/messages";
import { useAuth } from "@src/context/AuthContext";
import { useProfile } from "@src/hooks/queries/useProfile";
import { useCountdown } from "@src/hooks/useCountdown";

const RESEND_COOLDOWN_SECONDS = 60;

const MESSAGE_BY_CODE: Partial<Record<string, string>> = {
  [API_ERROR_CODES.INVALID_EMAIL_CODE]: INVALID_CODE_MESSAGE,
  [API_ERROR_CODES.EMAIL_CODE_COOLDOWN]: CODE_COOLDOWN_MESSAGE,
  [API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED]: CODE_DAILY_LIMIT_MESSAGE,
  [API_ERROR_CODES.EMAIL_TAKEN]: EMAIL_TAKEN_MESSAGE,
};

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof ApiError && error.code === code;

const toErrorMessage = (error: unknown): string => {
  if (!(error instanceof ApiError)) return GENERIC_ERROR_MESSAGE;
  const message = error.code ? MESSAGE_BY_CODE[error.code] : undefined;
  if (message) return message;
  return error.status === Number(StatusCodes.TOO_MANY_REQUESTS)
    ? TOO_MANY_ATTEMPTS_MESSAGE
    : GENERIC_ERROR_MESSAGE;
};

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
  // Only sign-up sends a code by itself; everyone else asks for one here.
  const [hasSentCode, setHasSentCode] = useState(isNewUser);

  useEffect(() => {
    if (isNewUser) start();
  }, [isNewUser, start]);

  // Confirming also refetches the profile, which would leave a second time.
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
        setError(toErrorMessage(err));
      } finally {
        setIsBusy(false);
      }
    },
    [continueAsVerified, start],
  );

  const isVerifiedElsewhere = profile?.isEmailVerified === true;
  useEffect(() => {
    if (isVerifiedElsewhere) void run(continueAsVerified);
  }, [isVerifiedElsewhere, run, continueAsVerified]);

  const handleCodeChange = (text: string) => {
    setCode(text.replace(/\D/g, ""));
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
