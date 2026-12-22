import { withTimeout } from "./withTimeout";

const ENQUEUE_TIMEOUT_MS = 5_000;

type JobQueue<T> = {
  add: (name: string, data: T, options: { jobId: string }) => Promise<unknown>;
};

/**
 * The shared `redisConnection` rejects commands at once while Redis is down,
 * but `add` first waits for the queue's initial connection, which never
 * settles if Redis was down at boot; the timeout bounds that wait.
 */
export const enqueueJob = async <T>(
  queue: JobQueue<T>,
  name: string,
  data: T,
  jobId: string,
): Promise<void> => {
  await withTimeout(queue.add(name, data, { jobId }), ENQUEUE_TIMEOUT_MS);
};
