import type { Prisma } from "@repo/db";

/**
 * Locks the user's row until the transaction ends, so other transactions that
 * take the same lock for this user wait their turn.
 */
export const lockUserRow = async (
  tx: Prisma.TransactionClient,
  userId: number,
): Promise<void> => {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
};
