import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import { ApiError, NO_RESPONSE_STATUS } from "@src/api";
import { CONNECTION_FAILED_MESSAGE } from "@src/constants/authMessages";
import {
  CODE_COOLDOWN_MESSAGE,
  CODE_DAILY_LIMIT_MESSAGE,
  CODE_UNAVAILABLE_MESSAGE,
  EMAIL_TAKEN_MESSAGE,
  INVALID_CODE_MESSAGE,
  PASSWORD_UNCHANGED_MESSAGE,
} from "@src/constants/emailVerificationMessages";
import {
  GENERIC_ERROR_MESSAGE,
  tooManyAttemptsMessage,
} from "@src/constants/messages";
import type { FormMessage } from "@src/types/form";

const MESSAGE_BY_CODE: Partial<Record<string, string>> = {
  [API_ERROR_CODES.INVALID_EMAIL_CODE]: INVALID_CODE_MESSAGE,
  [API_ERROR_CODES.EMAIL_CODE_COOLDOWN]: CODE_COOLDOWN_MESSAGE,
  [API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED]: CODE_DAILY_LIMIT_MESSAGE,
  [API_ERROR_CODES.EMAIL_TAKEN]: EMAIL_TAKEN_MESSAGE,
  [API_ERROR_CODES.PASSWORD_UNCHANGED]: PASSWORD_UNCHANGED_MESSAGE,
};

/** The message to show when a request in an emailed-code flow fails. */
export const toEmailCodeErrorMessage = (error: unknown): string => {
  if (!(error instanceof ApiError)) return GENERIC_ERROR_MESSAGE;
  const message = error.code ? MESSAGE_BY_CODE[error.code] : undefined;
  if (message) return message;
  if (error.status === Number(StatusCodes.TOO_MANY_REQUESTS)) {
    return tooManyAttemptsMessage(error.retryAfterSeconds);
  }
  return error.status === Number(StatusCodes.SERVICE_UNAVAILABLE)
    ? CODE_UNAVAILABLE_MESSAGE
    : GENERIC_ERROR_MESSAGE;
};

/** Where each error of an emailed-code form is shown. */
export type EmailCodeErrors = {
  code?: string;
  email?: string;
  password?: string;
  message?: FormMessage;
  isDailyLimitReached?: boolean;
};

export const toEmailCodeErrors = (error: unknown): EmailCodeErrors => {
  const text = toEmailCodeErrorMessage(error);
  if (!(error instanceof ApiError)) return { message: { text, tone: "error" } };
  if (error.status === NO_RESPONSE_STATUS) {
    return { message: CONNECTION_FAILED_MESSAGE };
  }
  switch (error.code) {
    case API_ERROR_CODES.INVALID_EMAIL_CODE:
      return { code: text };
    case API_ERROR_CODES.EMAIL_TAKEN:
      return { email: text };
    case API_ERROR_CODES.PASSWORD_UNCHANGED:
      return { password: text };
    case API_ERROR_CODES.EMAIL_CODE_COOLDOWN:
      return { message: { text, tone: "info" } };
    case API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED:
      return { message: { text, tone: "error" }, isDailyLimitReached: true };
    default:
      return { message: { text, tone: "error" } };
  }
};
