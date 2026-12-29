import { StatusCodes } from "http-status-codes";

import { ApiError, NO_RESPONSE_STATUS } from "@src/api";
import {
  CONNECTION_FAILED_MESSAGE,
  TOO_MANY_SIGN_INS_MESSAGE,
} from "@src/constants/authMessages";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";
import type { FormMessage } from "@src/types/form";

/** The failures that every way to sign in or sign up shares. */
export const toAuthFormMessage = (error: unknown): FormMessage => {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === NO_RESPONSE_STATUS) return CONNECTION_FAILED_MESSAGE;
  if (status === Number(StatusCodes.TOO_MANY_REQUESTS)) {
    return TOO_MANY_SIGN_INS_MESSAGE;
  }
  return { text: GENERIC_ERROR_MESSAGE, tone: "error" };
};
