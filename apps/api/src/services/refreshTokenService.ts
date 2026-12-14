import crypto from "crypto";
import ms from "ms";

import { getPrismaClient, type Prisma } from "@repo/db";

import { UnauthorizedError } from "../errors";
import { generateRefreshToken } from "../utils/generateRefreshToken";
import { env } from "../config/env";

export class RefreshTokenService {
  private get prisma() {
    return getPrismaClient();
  }

  private getExpiresAt(): Date {
    return new Date(Date.now() + ms(env.jwt.refreshExpiresIn));
  }

  private async insertRefreshToken(
    tx: Prisma.TransactionClient,
    userId: number,
    familyId: string,
  ): Promise<string> {
    const { raw, hash } = generateRefreshToken();

    await tx.refreshToken.create({
      data: {
        userId,
        tokenHash: hash,
        familyId,
        expiresAt: this.getExpiresAt(),
      },
    });

    return raw;
  }

  private async revokeFamilyAndReject(familyId: string): Promise<never> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError("Invalid refresh token");
  }

  async createRefreshToken(userId: number, familyId?: string): Promise<string> {
    return this.insertRefreshToken(
      this.prisma,
      userId,
      familyId ?? crypto.randomUUID(),
    );
  }

  async rotateRefreshToken(
    incomingRaw: string,
  ): Promise<{ userId: number; newRefreshToken: string }> {
    const hash = crypto.createHash("sha256").update(incomingRaw).digest("hex");

    const tokenRecord = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });

    if (!tokenRecord) {
      throw new UnauthorizedError("Invalid refresh token");
    }

    if (tokenRecord.revokedAt) {
      return this.revokeFamilyAndReject(tokenRecord.familyId);
    }

    if (tokenRecord.expiresAt <= new Date()) {
      throw new UnauthorizedError("Refresh token expired");
    }

    const newRefreshToken = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.refreshToken.updateMany({
        where: { id: tokenRecord.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) return null;

      return this.insertRefreshToken(
        tx,
        tokenRecord.userId,
        tokenRecord.familyId,
      );
    });

    if (newRefreshToken === null) {
      return this.revokeFamilyAndReject(tokenRecord.familyId);
    }

    return { userId: tokenRecord.userId, newRefreshToken };
  }

  async revokeToken(incomingRaw: string): Promise<void> {
    const hash = crypto.createHash("sha256").update(incomingRaw).digest("hex");

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

export default new RefreshTokenService();
