import { Queue } from "bullmq";

import { env } from "../config/env";
import { redisConnection } from "./redis";

export const FORM_ANALYSIS_QUEUE_NAME = "form-analysis";
export const ANALYSIS_JOB_NAME = "analyze-capture";
export const ANALYSIS_MAINTENANCE_QUEUE_NAME = "analysis-maintenance";
export const REAP_STUCK_JOB_NAME = "reap-stuck-analyses";

export const ACCOUNT_CLEANUP_QUEUE_NAME = "account-cleanup";
export const ACCOUNT_CLEANUP_JOB_NAME = "delete-user-files";

export type AccountCleanupJobData = { userUuid: string };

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

export const maintenanceQueue = new Queue(ANALYSIS_MAINTENANCE_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: true,
    removeOnFail: { count: 50 },
  },
});

export const accountCleanupQueue = new Queue<AccountCleanupJobData>(
  ACCOUNT_CLEANUP_QUEUE_NAME,
  {
    connection: redisConnection,
    defaultJobOptions: {
      // The delay outlasts the 5-minute avatar upload URLs; retries span ~8.5 hours.
      delay: 15 * 60 * 1000,
      attempts: 10,
      backoff: { type: "exponential", delay: 60 * 1000 },
      removeOnComplete: true,
      removeOnFail: false,
    },
  },
);
