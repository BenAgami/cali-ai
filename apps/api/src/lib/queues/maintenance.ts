import { Queue } from "bullmq";

import { redisConnection } from "../redis";

export const ANALYSIS_MAINTENANCE_QUEUE_NAME = "analysis-maintenance";
export const REAP_STUCK_JOB_NAME = "reap-stuck-analyses";
export const DELETE_UNVERIFIED_ACCOUNTS_JOB_NAME = "delete-unverified-accounts";

export const maintenanceQueue = new Queue(ANALYSIS_MAINTENANCE_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: true,
    removeOnFail: { count: 50 },
  },
});
