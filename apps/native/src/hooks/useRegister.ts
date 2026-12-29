import { useState } from "react";

import { API_ERROR_CODES, type RegisterValues } from "@repo/common";

import { ApiError, authApi } from "@src/api";
import { EMAIL_TAKEN_FIELD_ERROR } from "@src/constants/authMessages";
import { useEnterApp } from "@src/hooks/useEnterApp";
import { useSignInRequest } from "@src/hooks/useSignInRequest";
import type { FormMessage } from "@src/types/form";
import { toAuthFormMessage } from "@src/utils/authErrors";

export const useRegister = () => {
  const enterApp = useEnterApp();
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const { isBusy, runSignIn } = useSignInRequest();

  const clearErrors = () => {
    setMessage(null);
    setEmailError(null);
  };

  const handleSignUp = (data: RegisterValues) =>
    runSignIn(async () => {
      clearErrors();
      try {
        await enterApp(await authApi.register(data), { isNewUser: true });
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.code === API_ERROR_CODES.EMAIL_TAKEN
        ) {
          setEmailError(EMAIL_TAKEN_FIELD_ERROR);
        } else {
          setMessage(toAuthFormMessage(error));
        }
      }
    });

  return { handleSignUp, isBusy, message, emailError, clearErrors };
};
