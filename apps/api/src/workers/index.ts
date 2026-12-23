import { Worker } from "bullmq";
import type IORedis from "ioredis";

import { env } from "../config/env";
import { logger } from "../lib/logger";
import {
  ACCOUNT_CLEANUP_QUEUE_NAME,
  ANALYSIS_MAINTENANCE_QUEUE_NAME,
  EMAIL_QUEUE_NAME,
  FORM_ANALYSIS_QUEUE_NAME,
  REAP_STUCK_JOB_NAME,
  maintenanceQueue,
  type AccountCleanupJobData,
  type AnalysisJobData,
  type EmailJobData,
} from "../lib/queues";
import { createRedisConnection } from "../lib/redis";
import { toError } from "../utils/toError";
import {
  onAccountCleanupJobFailed,
  processAccountCleanupJob,
} from "./accountCleanupProcessor";
import { onAnalysisJobFailed, processAnalysisJob } from "./analysisProcessor";
import { onEmailJobFailed, processEmailJob } from "./emailProcessor";
import { processReapJob } from "./reaperProcessor";

const ANALYSIS_WORKER_CONCURRENCY = 5;
const EMAIL_WORKER_CONCURRENCY = 5;
/** Resend allows 10 requests/s per team; the rest is left for other API keys. */
const EMAIL_RATE_LIMIT = { max: 5, duration: 1000 };
const REAPER_SCHEDULER_ID = "reap-stuck-analyses";

type RunningWorker = { worker: Worker; connection: IORedis };
let running: RunningWorker[] = [];

export const startWorkers = async (): Promise<void> => {
  if (running.length > 0) return;

  const analysisConnection = createRedisConnection();
  const analysisWorker = new Worker<AnalysisJobData>(
    FORM_ANALYSIS_QUEUE_NAME,
    processAnalysisJob,
    {
      connection: analysisConnection,
      concurrency: ANALYSIS_WORKER_CONCURRENCY,
    },
  );
  analysisWorker.on("failed", (job, error) => {
    onAnalysisJobFailed(job, error).catch((handlerError: unknown) =>
      logger.error(
        { err: toError(handlerError) },
        "Failed to record analysis job failure",
      ),
    );
  });
  analysisWorker.on("error", (error) =>
    logger.error({ err: error }, "Analysis worker error"),
  );

  const maintenanceConnection = createRedisConnection();
  const maintenanceWorker = new Worker(
    ANALYSIS_MAINTENANCE_QUEUE_NAME,
    processReapJob,
    { connection: maintenanceConnection, concurrency: 1 },
  );
  maintenanceWorker.on("error", (error) =>
    logger.error({ err: error }, "Maintenance worker error"),
  );

  const accountCleanupConnection = createRedisConnection();
  const accountCleanupWorker = new Worker<AccountCleanupJobData>(
    ACCOUNT_CLEANUP_QUEUE_NAME,
    processAccountCleanupJob,
    { connection: accountCleanupConnection, concurrency: 1 },
  );
  accountCleanupWorker.on("failed", onAccountCleanupJobFailed);
  accountCleanupWorker.on("error", (error) =>
    logger.error({ err: error }, "Account cleanup worker error"),
  );

  const emailConnection = createRedisConnection();
  const emailWorker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    processEmailJob,
    {
      connection: emailConnection,
      concurrency: EMAIL_WORKER_CONCURRENCY,
      limiter: EMAIL_RATE_LIMIT,
    },
  );
  emailWorker.on("failed", (job, error) => {
    onEmailJobFailed(job, error).catch((handlerError: unknown) =>
      logger.error(
        { err: toError(handlerError), jobId: job?.id },
        "Failed to discard the code of an unsent email",
      ),
    );
  });
  emailWorker.on("error", (error) =>
    logger.error({ err: error }, "Email worker error"),
  );

  running = [
    { worker: analysisWorker as Worker, connection: analysisConnection },
    { worker: maintenanceWorker, connection: maintenanceConnection },
    {
      worker: accountCleanupWorker as Worker,
      connection: accountCleanupConnection,
    },
    { worker: emailWorker as Worker, connection: emailConnection },
  ];

  await maintenanceQueue.upsertJobScheduler(
    REAPER_SCHEDULER_ID,
    { every: env.analysis.reaperIntervalMs },
    { name: REAP_STUCK_JOB_NAME },
  );

  logger.info(
    { concurrency: ANALYSIS_WORKER_CONCURRENCY },
    "Analysis workers started",
  );
};

export const stopWorkers = async (): Promise<void> => {
  const stopping = running;
  running = [];
  for (const { worker, connection } of stopping) {
    await worker.close();
    await connection.quit();
  }
};
