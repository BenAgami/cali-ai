import { StatusCodes } from "http-status-codes";

import { ApiError, NO_RESPONSE_STATUS } from "@src/api";

export const hasStatus = (error: unknown, ...statuses: number[]): boolean =>
  error instanceof ApiError && statuses.includes(error.status);

export const hasCode = (error: unknown, code: string): boolean =>
  error instanceof ApiError && error.code === code;

/** A proxy that gives up on the API doesn't know what the API did. */
export const isOutcomeUnknownAfter = (error: unknown): boolean =>
  hasStatus(
    error,
    NO_RESPONSE_STATUS,
    StatusCodes.BAD_GATEWAY,
    StatusCodes.GATEWAY_TIMEOUT,
  );
