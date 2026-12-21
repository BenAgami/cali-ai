import { redisConnection } from "../../../src/lib/redis";
import {
  accountCleanupQueue,
  closeQueues,
  emailQueue,
  formAnalysisQueue,
} from "../../../src/lib/queues";
import { closeProgressBus } from "../../../src/lib/progressBus";

export const resetAnalysisQueue = () =>
  formAnalysisQueue.obliterate({ force: true });

export const resetAccountCleanupQueue = () =>
  accountCleanupQueue.obliterate({ force: true });

export const resetEmailQueue = () => emailQueue.obliterate({ force: true });

export const closeQueueConnections = async () => {
  await closeQueues();
  await closeProgressBus();
  await redisConnection.quit();
};
