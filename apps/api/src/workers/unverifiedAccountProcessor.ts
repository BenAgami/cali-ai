import type { Job } from "bullmq";

import { logger } from "../lib/logger";
import emailVerificationService from "../services/emailVerificationService";

export const processDeleteUnverifiedJob = async (
  job: Job,
): Promise<{ deleted: number }> => {
  const log = logger.child({ jobId: job.id ?? "" });
  const deleted = await emailVerificationService.deleteExpiredUnverified(
    new Date(),
  );

  if (deleted > 0) {
    log.info({ count: deleted }, "Deleted expired unverified accounts");
  }

  return { deleted };
};
