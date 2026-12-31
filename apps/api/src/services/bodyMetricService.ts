import { getPrismaClient, type Prisma } from "@repo/db";
import type { BodyMetricInput } from "@repo/common";

import { getUserIdByUuid } from "../utils/getUserIdByUuid";
import { lockUserRow } from "../utils/lockUserRow";

const roundOneDecimal = (value: number): number => Math.round(value * 10) / 10;

export type LatestBodyMetric = {
  heightCm: number | null;
  weightKg: number | null;
  createdAt: Date;
};

const bodyMetricSelect = {
  heightCm: true,
  weightKg: true,
  createdAt: true,
} as const;

export class BodyMetricService {
  private get prisma() {
    return getPrismaClient();
  }

  async getLatest(
    userId: number,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<LatestBodyMetric | null> {
    return client.bodyMetric.findFirst({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: bodyMetricSelect,
    });
  }

  /**
   * Copies a missing value from the latest record, so each record stays as
   * complete as it can be. The lock makes two requests with one value each take
   * turns, so the second one copies what the first one saved.
   */
  async saveIfChanged(
    userUuid: string,
    input: BodyMetricInput,
  ): Promise<{ bodyMetric: LatestBodyMetric; created: boolean }> {
    const userId = await getUserIdByUuid(this.prisma, userUuid);

    return this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);

      const latest = await this.getLatest(userId, tx);
      const heightCm =
        input.heightCm === undefined
          ? (latest?.heightCm ?? null)
          : roundOneDecimal(input.heightCm);
      const weightKg =
        input.weightKg === undefined
          ? (latest?.weightKg ?? null)
          : roundOneDecimal(input.weightKg);

      if (
        latest &&
        latest.heightCm === heightCm &&
        latest.weightKg === weightKg
      ) {
        return { bodyMetric: latest, created: false };
      }

      const bodyMetric = await tx.bodyMetric.create({
        data: { userId, heightCm, weightKg },
        select: bodyMetricSelect,
      });
      return { bodyMetric, created: true };
    });
  }
}

export default new BodyMetricService();
