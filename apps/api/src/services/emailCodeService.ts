import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import ms from "ms";

import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient, type EmailCodePurpose, type Prisma } from "@repo/db";

import { env } from "../config/env";
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
  TooManyRequestsError,
} from "../errors";
import { logger } from "../lib/logger";
import { SEND_EMAIL_JOB_NAME, emailQueue } from "../lib/queues";
import { enqueueJob } from "../utils/enqueueJob";
import { lockUserRow } from "../utils/lockUserRow";
import { toError } from "../utils/toError";

const CODE_LENGTH = 6;
const DAILY_CAP_WINDOW_MS = ms("24h");

const TEMPLATE_BY_PURPOSE = {
  EMAIL_VERIFICATION: "verification-code",
  PASSWORD_RESET: "password-reset-code",
  ACCOUNT_DELETION: "deletion-code",
} as const satisfies Record<EmailCodePurpose, string>;

const generateCode = (): string =>
  randomInt(10 ** CODE_LENGTH)
    .toString()
    .padStart(CODE_LENGTH, "0");

/** The user and purpose are part of the hash, so it only fits its own row. */
const hashCode = (
  userId: number,
  purpose: EmailCodePurpose,
  code: string,
): string =>
  createHmac("sha256", env.emailCode.secret)
    .update(`${userId}:${purpose}:${code}`)
    .digest("hex");

const isSameHash = (a: string, b: string): boolean => {
  const bufferA = Buffer.from(a, "hex");
  const bufferB = Buffer.from(b, "hex");
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB);
};

export class EmailCodeService {
  private get prisma() {
    return getPrismaClient();
  }

  /**
   * Emails the user a new code, which replaces any earlier one. Earlier codes
   * are kept for a day, so that the daily cap can count them.
   */
  async issueCode(userId: number, purpose: EmailCodePurpose): Promise<void> {
    const code = generateCode();

    const { codeId, email } = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (!user) throw new NotFoundError("User not found");

      const now = Date.now();
      const recentCode = await tx.emailCode.findFirst({
        where: {
          userId,
          purpose,
          createdAt: { gt: new Date(now - ms(env.emailCode.resendCooldown)) },
        },
        select: { id: true },
      });
      if (recentCode) {
        throw new TooManyRequestsError(
          "Please wait a moment before asking for another code.",
          API_ERROR_CODES.EMAIL_CODE_COOLDOWN,
        );
      }

      const capWindowStart = new Date(now - DAILY_CAP_WINDOW_MS);
      const issuedLast24hCount = await tx.emailCode.count({
        where: { userId, purpose, createdAt: { gte: capWindowStart } },
      });
      if (issuedLast24hCount >= env.emailCode.dailyCap) {
        throw new TooManyRequestsError(
          "You've asked for too many codes today. Try again tomorrow.",
          API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED,
        );
      }

      await tx.emailCode.deleteMany({
        where: { userId, purpose, createdAt: { lt: capWindowStart } },
      });
      const { id } = await tx.emailCode.create({
        data: {
          userId,
          purpose,
          codeHash: hashCode(userId, purpose, code),
          expiresAt: new Date(now + ms(env.emailCode.ttl)),
          createdAt: new Date(now),
        },
        select: { id: true },
      });
      return { codeId: id, email: user.email };
    });

    await this.enqueueCodeEmail({ codeId, email, purpose, code });
  }

  /**
   * Uses up the code, or throws the same error whatever the reason it failed.
   * The lock makes parallel guesses take turns, so they can't get past the
   * attempt limit. The error is thrown after the transaction, because throwing
   * inside it would roll back the attempt count.
   */
  async verifyCode(
    userId: number,
    purpose: EmailCodePurpose,
    code: string,
  ): Promise<void> {
    const isAccepted = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);

      const activeCode = await this.findActiveCode(tx, userId, purpose);
      if (!activeCode) return false;

      const isMatch = isSameHash(
        activeCode.codeHash,
        hashCode(userId, purpose, code),
      );
      const { count } = await tx.emailCode.updateMany({
        where: { id: activeCode.id, consumedAt: null },
        data: isMatch
          ? { consumedAt: new Date() }
          : { attempts: { increment: 1 } },
      });
      return isMatch && count === 1;
    });

    if (!isAccepted) {
      throw new BadRequestError(
        "This code is wrong or has expired.",
        API_ERROR_CODES.INVALID_EMAIL_CODE,
      );
    }
  }

  /** Whether the code would still be accepted, so its email is worth sending. */
  async isCodeActive(codeId: number): Promise<boolean> {
    const code = await this.prisma.emailCode.findUnique({
      where: { id: codeId },
      select: { userId: true, purpose: true },
    });
    if (!code) return false;

    const activeCode = await this.findActiveCode(
      this.prisma,
      code.userId,
      code.purpose,
    );
    return activeCode?.id === codeId;
  }

  /**
   * Deletes a code whose email couldn't be sent. The user can then ask again
   * without waiting for the cooldown or losing part of the daily cap, and the
   * previous code works again. A used code is kept: its email did arrive, and
   * deleting it would bring the previous code back.
   */
  async discardUnsentCode(codeId: number): Promise<void> {
    await this.prisma.emailCode.deleteMany({
      where: { id: codeId, consumedAt: null },
    });
  }

  /** Only the newest code can be active, even if an earlier one hasn't expired. */
  private async findActiveCode(
    tx: Prisma.TransactionClient,
    userId: number,
    purpose: EmailCodePurpose,
  ) {
    const newestCode = await tx.emailCode.findFirst({
      where: { userId, purpose },
      orderBy: { id: "desc" },
      select: {
        id: true,
        codeHash: true,
        attempts: true,
        expiresAt: true,
        consumedAt: true,
      },
    });
    if (!newestCode) return null;

    const isActive =
      newestCode.consumedAt === null &&
      newestCode.expiresAt.getTime() > Date.now() &&
      newestCode.attempts < env.emailCode.maxAttempts;
    return isActive ? newestCode : null;
  }

  /**
   * Discards the code if its email can't be queued. If the job is queued late
   * anyway, the worker skips it.
   */
  private async enqueueCodeEmail({
    codeId,
    email,
    purpose,
    code,
  }: {
    codeId: number;
    email: string;
    purpose: EmailCodePurpose;
    code: string;
  }): Promise<void> {
    try {
      await enqueueJob(
        emailQueue,
        SEND_EMAIL_JOB_NAME,
        {
          to: email,
          codeId,
          template: TEMPLATE_BY_PURPOSE[purpose],
          variables: {
            code,
            expiresInMinutes: Math.floor(ms(env.emailCode.ttl) / ms("1m")),
          },
        },
        `email-${randomUUID()}`,
      );
    } catch (error) {
      logger.error(
        { err: toError(error), codeId, purpose },
        "Failed to enqueue code email",
      );
      await this.discardUnsentCode(codeId);
      throw new ServiceUnavailableError(
        "We couldn't send the code, please retry shortly",
      );
    }
  }
}

export default new EmailCodeService();
