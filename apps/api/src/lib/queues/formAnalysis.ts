import { Queue } from "bullmq";

import { env } from "../../config/env";
import { redisConnection } from "../redis";

export const FORM_ANALYSIS_QUEUE_NAME = "form-analysis";
export const ANALYSIS_JOB_NAME = "analyze-capture";

export type AnalysisJobData = {
  recordedSetId: number;
  captureId: number;
};

export const formAnalysisQueue = new Queue<AnalysisJobData>(
  FORM_ANALYSIS_QUEUE_NAME,
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: env.analysis.maxAttempts,
      backoff: { type: "exponential", delay: env.analysis.backoffDelayMs },
      removeOnComplete: { count: 1000 },
      removeOnFail: { count: 5000 },
    },
  },
);
