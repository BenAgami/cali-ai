import { setTimeout } from "timers/promises";

import type { getPrismaClient } from "@repo/db";

export const waitForLockWaiters = async (
  prisma: ReturnType<typeof getPrismaClient>,
  expected: number,
) => {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting >= expected) return;
    await setTimeout(20);
  }
  throw new Error(`Timed out waiting for ${expected} lock waiters`);
};
