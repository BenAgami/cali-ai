import { Queue } from "bullmq";

import { redisConnection } from "../redis";

export const ACCOUNT_CLEANUP_QUEUE_NAME = "account-cleanup";
export const ACCOUNT_CLEANUP_JOB_NAME = "delete-user-files";

export type AccountCleanupJobData = { userUuid: string };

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
