import type { Job } from "bullmq";

import { logger } from "../lib/logger";
import analysisStateService from "../services/analysisStateService";

export const processReapJob = async (
  job: Job,
): Promise<{ reaped: number; deletedPending: number }> => {
  const log = logger.child({ jobId: job.id ?? "" });
  const now = new Date();
  const ids = await analysisStateService.reapStuck(now, log);

  if (ids.length > 0) {
    log.warn({ recordedSetIds: ids }, "Failed stuck recorded set analyses");
  }

  const deletedPending = await analysisStateService.deleteAbandonedPending(now);

  if (deletedPending > 0) {
    log.info(
      { count: deletedPending },
      "Deleted abandoned pending recorded sets",
    );
  }

  return { reaped: ids.length, deletedPending };
};
