import { useState } from "react";
import { StatusCodes } from "http-status-codes";

import type { LoginValues } from "@repo/common";

import { ApiError, authApi } from "@src/api";
import { WRONG_LOGIN_DETAILS_MESSAGE } from "@src/constants/authMessages";
import { useEnterApp } from "@src/hooks/useEnterApp";
import { useSignInRequest } from "@src/hooks/useSignInRequest";
import type { FormMessage } from "@src/types/form";
import { toAuthFormMessage } from "@src/utils/authErrors";

const toLoginMessage = (error: unknown): FormMessage =>
  error instanceof ApiError && error.status === Number(StatusCodes.UNAUTHORIZED)
    ? WRONG_LOGIN_DETAILS_MESSAGE
    : toAuthFormMessage(error);

export const useLogin = () => {
  const enterApp = useEnterApp();
  const [message, setMessage] = useState<FormMessage | null>(null);
  const { isBusy, runSignIn } = useSignInRequest();

  const handleSignIn = (data: LoginValues) =>
    runSignIn(async () => {
      setMessage(null);
      try {
        await enterApp(await authApi.login(data), { isNewUser: false });
      } catch (error) {
        setMessage(toLoginMessage(error));
      }
    });

  return {
    handleSignIn,
    isBusy,
    message,
    clearMessage: () => setMessage(null),
  };
};
