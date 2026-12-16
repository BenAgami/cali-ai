import { QueryClient } from "@tanstack/react-query";
import { StatusCodes } from "http-status-codes";

import { ApiError } from "./errors";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          error.status === Number(StatusCodes.UNAUTHORIZED)
        )
          return false;
        return failureCount < 2;
      },
    },
  },
});
