import { useQuery } from "@tanstack/react-query";
import { StatusCodes } from "http-status-codes";
import type { FormAnalysisResponse } from "@repo/common";

import { ApiError, analysisKeys, sessionsApi } from "@src/api";

const MAX_RETRIES = 2;

export const useSessionAnalysis = (sessionId: number | undefined) =>
  useQuery<FormAnalysisResponse, Error>({
    queryKey: analysisKeys.session(sessionId!),
    queryFn: () => sessionsApi.getAnalysis(sessionId!),
    enabled: sessionId !== undefined,
    staleTime: Infinity,
    retry: (count, error) =>
      !(
        error instanceof ApiError &&
        error.status === Number(StatusCodes.CONFLICT)
      ) && count < MAX_RETRIES,
  });
