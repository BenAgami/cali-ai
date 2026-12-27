import crypto from "crypto";
import ms from "ms";

import { getPrismaClient, type Prisma, type Role } from "@repo/db";

import { UnauthorizedError } from "../errors";
import { generateRefreshToken } from "../utils/generateRefreshToken";
import { lockUserRow } from "../utils/lockUserRow";
import { env } from "../config/env";

type RotatedToken = {
  user: {
    uuid: string;
    role: Role;
    emailVerifiedAt: Date | null;
    sessionVersion: number;
  };
  newRefreshToken: string;
};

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

  /**
   * Rejects if the user was signed out everywhere after `sessionVersion` was
   * read. The lock means that sign-out either sees this token or is seen here.
   * Pass `tx` to create the token together with the caller's own changes.
   */
  async createRefreshToken(
    userId: number,
    sessionVersion: number,
    tx?: Prisma.TransactionClient,
  ): Promise<string> {
    if (!tx) {
      return this.prisma.$transaction((newTx) =>
        this.createRefreshToken(userId, sessionVersion, newTx),
      );
    }

    await lockUserRow(tx, userId);

    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { sessionVersion: true },
    });
    if (user?.sessionVersion !== sessionVersion) {
      throw new UnauthorizedError("Please sign in again.");
    }

    return this.insertRefreshToken(tx, userId, crypto.randomUUID());
  }

  /**
   * The lock keeps a rotation from adding a token that a simultaneous sign-out
   * would miss. The user is read under it, so the access token matches.
   */
  async rotateRefreshToken(incomingRaw: string): Promise<RotatedToken> {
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

    const rotated = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, tokenRecord.userId);

      const { count } = await tx.refreshToken.updateMany({
        where: { id: tokenRecord.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) return null;

      const newRefreshToken = await this.insertRefreshToken(
        tx,
        tokenRecord.userId,
        tokenRecord.familyId,
      );
      const user = await tx.user.findUniqueOrThrow({
        where: { id: tokenRecord.userId },
        select: {
          uuid: true,
          role: true,
          emailVerifiedAt: true,
          sessionVersion: true,
        },
      });
      return { user, newRefreshToken };
    });

    if (rotated === null) {
      return this.revokeFamilyAndReject(tokenRecord.familyId);
    }

    return rotated;
  }

  /** Covers every family. The caller must hold the user's row lock. */
  async revokeAllTokens(
    tx: Prisma.TransactionClient,
    userId: number,
  ): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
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
