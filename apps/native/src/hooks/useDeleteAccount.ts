import { useRef, useState } from "react";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import { ApiError, userApi } from "@src/api";
import {
  DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE,
  INCORRECT_PASSWORD_MESSAGE,
} from "@src/constants/accountDeletionMessages";
import {
  GENERIC_ERROR_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
} from "@src/constants/messages";
import { useAuth } from "@src/context/AuthContext";

const NO_RESPONSE_STATUS = 0;

const toErrorMessage = (error: unknown): string => {
  if (!(error instanceof ApiError)) return GENERIC_ERROR_MESSAGE;
  if (error.code === API_ERROR_CODES.INCORRECT_PASSWORD) {
    return INCORRECT_PASSWORD_MESSAGE;
  }
  if (error.status === Number(StatusCodes.TOO_MANY_REQUESTS)) {
    return TOO_MANY_ATTEMPTS_MESSAGE;
  }
  if (error.status === NO_RESPONSE_STATUS) {
    return DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE;
  }
  return GENERIC_ERROR_MESSAGE;
};

export const useDeleteAccount = () => {
  const { endSession } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isOutcomeUnknown = useRef(false);

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    setError(null);
  };

  const handleDelete = async () => {
    setError(null);
    setIsDeleting(true);
    try {
      await userApi.deleteAccount({ password });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : undefined;

      const isAlreadyDeleted =
        isOutcomeUnknown.current && status === Number(StatusCodes.UNAUTHORIZED);

      if (!isAlreadyDeleted) {
        if (status === NO_RESPONSE_STATUS) isOutcomeUnknown.current = true;
        setError(toErrorMessage(err));
        setIsDeleting(false);
        return;
      }
    }
    await endSession({ shouldCancelReminders: true });
  };

  return {
    password,
    error,
    isDeleting,
    canDelete: password.length > 0 && !isDeleting,
    handlePasswordChange,
    handleDelete,
  };
};
