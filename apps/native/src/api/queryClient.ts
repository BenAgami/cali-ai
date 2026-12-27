import { QueryClient } from "@tanstack/react-query";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import { ApiError } from "./errors";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          (error.status === Number(StatusCodes.UNAUTHORIZED) ||
            error.code === API_ERROR_CODES.EMAIL_NOT_VERIFIED)
        )
          return false;
        return failureCount < 2;
      },
    },
  },
});
