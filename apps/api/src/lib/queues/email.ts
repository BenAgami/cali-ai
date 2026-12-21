import { Queue } from "bullmq";

import type { TemplatedEmail } from "../email/templates";
import { redisConnection } from "../redis";

export const EMAIL_QUEUE_NAME = "email";
export const SEND_EMAIL_JOB_NAME = "send-email";

/** Emails that carry a code set `codeId`, so stale ones can be skipped. */
export type EmailJobData = { to: string; codeId?: number } & TemplatedEmail;

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    // Retries span ~2 minutes, timeouts included. The shortest code lifetime
    // that env.ts allows is 5 minutes.
    attempts: 5,
    backoff: { type: "exponential", delay: 5 * 1000, jitter: 0.5 },
    // The job data can hold a plaintext code, so finished jobs are not kept.
    // An age limit isn't enough: BullMQ only applies it when another job fails.
    removeOnComplete: true,
    removeOnFail: true,
  },
});
