import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StatusCodes } from "http-status-codes";

import { useAuth } from "@src/context/AuthContext";
import { authApi, ApiError } from "@src/api";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";
import type { RegisterValues } from "@repo/common";

export const useRegister = () => {
  const { setToken } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  const handleSignUp = async (data: RegisterValues) => {
    setError(null);
    try {
      const result = await authApi.register(data);
      await setToken(result.token, result.refreshToken);
      const destination = returnTo?.startsWith("/") ? returnTo : "/";
      router.replace({
        pathname: "/onboarding-body-metrics",
        params: { returnTo: destination },
      });
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === Number(StatusCodes.CONFLICT)
      ) {
        setError("An account with this email already exists.");
      } else {
        setError(GENERIC_ERROR_MESSAGE);
      }
    }
  };

  return { handleSignUp, error };
};
