import { UnrecoverableError, type Job } from "bullmq";

import { EmailSendError, getEmailTransport } from "../lib/email";
import { renderEmail } from "../lib/email/templates";
import { logger } from "../lib/logger";
import type { EmailJobData } from "../lib/queues";
import emailCodeService from "../services/emailCodeService";

const createJobLogger = (job: Job<EmailJobData>) =>
  logger.child({ jobId: job.id ?? "", template: job.data.template });

export const processEmailJob = async (
  job: Job<EmailJobData>,
): Promise<void> => {
  if (!job.id) throw new UnrecoverableError("Email job has no ID");

  const { to, codeId } = job.data;
  if (codeId !== undefined && !(await emailCodeService.isCodeActive(codeId))) {
    createJobLogger(job).info(
      { codeId },
      "Email skipped; its code is no longer active",
    );
    return;
  }

  try {
    await getEmailTransport().send(
      { to, ...renderEmail(job.data) },
      { idempotencyKey: job.id },
    );
  } catch (error) {
    if (error instanceof EmailSendError && !error.isRetryable) {
      throw new UnrecoverableError(error.message);
    }
    throw error;
  }

  createJobLogger(job).info("Email sent");
};

export const onEmailJobFailed = async (
  job: Job<EmailJobData> | undefined,
  error: Error,
): Promise<void> => {
  if (!job) return;

  const log = createJobLogger(job);
  const hasAttemptsLeft = job.attemptsMade < (job.opts.attempts ?? 1);
  if (hasAttemptsLeft && !(error instanceof UnrecoverableError)) {
    log.warn(
      { err: error, attempt: job.attemptsMade },
      "Email attempt failed; retrying",
    );
    return;
  }
  log.error({ err: error }, "Email failed permanently");

  const { codeId } = job.data;
  if (codeId !== undefined) await emailCodeService.discardUnsentCode(codeId);
};
