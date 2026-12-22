import type { Job } from "bullmq";

import { logger } from "../lib/logger";
import type { AccountCleanupJobData } from "../lib/queues";
import accountDeletionService from "../services/accountDeletionService";
import userService from "../services/userService";

const createJobLogger = (job: Job<AccountCleanupJobData>) =>
  logger.child({ jobId: job.id ?? "", userUuid: job.data.userUuid });

export const processAccountCleanupJob = async (
  job: Job<AccountCleanupJobData>,
): Promise<void> => {
  const { userUuid } = job.data;
  const log = createJobLogger(job);

  if (await userService.isExistingUser(userUuid)) {
    log.warn("Account was not deleted; keeping its files");
    return;
  }

  const deletedCount = await accountDeletionService.deleteUserFiles(userUuid);
  log.info({ count: deletedCount }, "Deleted files of a deleted account");
};

export const onAccountCleanupJobFailed = (
  job: Job<AccountCleanupJobData> | undefined,
  error: Error,
): void => {
  if (!job) return;

  const log = createJobLogger(job);
  if (job.attemptsMade < (job.opts.attempts ?? 1)) {
    log.warn(
      { err: error, attempt: job.attemptsMade },
      "Account cleanup attempt failed; retrying",
    );
    return;
  }
  log.error({ err: error }, "Account cleanup failed permanently");
};
