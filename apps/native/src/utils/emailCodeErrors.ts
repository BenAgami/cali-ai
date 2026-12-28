import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import { ApiError } from "@src/api";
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
