import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import ms from "ms";

import { API_ERROR_CODES, EMAIL_CODE_LENGTH } from "@repo/common";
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

const DAILY_LIMIT_WINDOW_MS = ms("24h");

const TEMPLATE_BY_PURPOSE = {
  EMAIL_VERIFICATION: "verification-code",
  PASSWORD_RESET: "password-reset-code",
  ACCOUNT_DELETION: "deletion-code",
} as const satisfies Record<EmailCodePurpose, string>;

const generateCode = (): string =>
  randomInt(10 ** EMAIL_CODE_LENGTH)
    .toString()
    .padStart(EMAIL_CODE_LENGTH, "0");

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

export const createInvalidCodeError = () =>
  new BadRequestError(
    "This code is wrong or has expired.",
    API_ERROR_CODES.INVALID_EMAIL_CODE,
  );

/** Skipping the cooldown is only for an address that hasn't had a code yet. */
export type IssueCodeOptions = { shouldSkipCooldown?: boolean };

/** A code that isn't consumed still works, but a wrong guess always counts. */
type VerifyCodeOptions = { shouldConsume?: boolean };

export class EmailCodeService {
  private get prisma() {
    return getPrismaClient();
  }

  /**
   * Emails the user a new code, which replaces any earlier one. Codes are kept
   * for a day, whatever happens to their emails, so that the daily limits can
   * count them.
   */
  async issueCode(
    userId: number,
    purpose: EmailCodePurpose,
    { shouldSkipCooldown = false }: IssueCodeOptions = {},
  ): Promise<void> {
    const code = generateCode();

    const { codeId, email } = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (!user) throw new NotFoundError("User not found");

      const now = Date.now();
      const recentCode = shouldSkipCooldown
        ? null
        : await tx.emailCode.findFirst({
            where: {
              userId,
              purpose,
              createdAt: {
                gt: new Date(now - ms(env.emailCode.resendCooldown)),
              },
            },
            select: { id: true },
          });
      if (recentCode) {
        throw new TooManyRequestsError(
          "Please wait a moment before asking for another code.",
          API_ERROR_CODES.EMAIL_CODE_COOLDOWN,
        );
      }

      const windowStart = new Date(now - DAILY_LIMIT_WINDOW_MS);
      if (await this.hasReachedDailyLimit(tx, userId, purpose, windowStart)) {
        throw new TooManyRequestsError(
          "You've asked for too many codes today. Try again tomorrow.",
          API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED,
        );
      }

      await tx.emailCode.deleteMany({
        where: { userId, purpose, createdAt: { lt: windowStart } },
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
   * Uses up the code unless told not to, or throws the same error whatever the
   * reason it failed. The lock makes parallel guesses take turns, so they can't
   * get past the attempt limit. The error is thrown after the transaction,
   * because throwing inside it would roll back the attempt count.
   */
  async verifyCode(
    userId: number,
    purpose: EmailCodePurpose,
    code: string,
    { shouldConsume = true }: VerifyCodeOptions = {},
  ): Promise<void> {
    const isAccepted = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);

      const activeCode = await this.findActiveCode(tx, userId, purpose);
      if (!activeCode) return false;

      const isMatch = isSameHash(
        activeCode.codeHash,
        hashCode(userId, purpose, code),
      );
      if (isMatch && !shouldConsume) return true;

      const { count } = await tx.emailCode.updateMany({
        where: { id: activeCode.id, consumedAt: null },
        data: isMatch
          ? { consumedAt: new Date() }
          : { attempts: { increment: 1 } },
      });
      return isMatch && count === 1;
    });

    if (!isAccepted) throw createInvalidCodeError();
  }

  /**
   * Uses up a code that `verifyCode` already accepted, inside the caller's
   * transaction, so the code still works if the caller's own changes fail. A
   * rejected code isn't counted as a guess here, because throwing rolls back.
   * The caller must hold the user's row lock.
   */
  async consumeCode(
    tx: Prisma.TransactionClient,
    userId: number,
    purpose: EmailCodePurpose,
    code: string,
  ): Promise<void> {
    const activeCode = await this.findActiveCode(tx, userId, purpose);
    const isMatch =
      activeCode !== null &&
      isSameHash(activeCode.codeHash, hashCode(userId, purpose, code));
    if (!isMatch) throw createInvalidCodeError();

    await tx.emailCode.update({
      where: { id: activeCode.id },
      data: { consumedAt: new Date() },
    });
  }

  /**
   * Stops the user's codes from working. The rows stay, so they still count
   * towards the daily limits. The caller must hold the user's row lock.
   */
  async invalidateCodes(
    tx: Prisma.TransactionClient,
    userId: number,
    purpose: EmailCodePurpose,
  ): Promise<void> {
    await tx.emailCode.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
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

  /** Makes the code's email count towards the daily cap. */
  async markCodeSent(codeId: number): Promise<void> {
    await this.prisma.emailCode.updateMany({
      where: { id: codeId },
      data: { sentAt: new Date() },
    });
  }

  /**
   * The cap on emails counts only sent ones, so an outage can't lock the user
   * out. The limit on wrong guesses counts every code, because even an email
   * that seemed to fail leaves a code that can be guessed.
   */
  private async hasReachedDailyLimit(
    tx: Prisma.TransactionClient,
    userId: number,
    purpose: EmailCodePurpose,
    windowStart: Date,
  ): Promise<boolean> {
    const where = { userId, purpose, createdAt: { gte: windowStart } };
    const sentCount = await tx.emailCode.count({
      where: { ...where, sentAt: { not: null } },
    });
    const { _sum: sum } = await tx.emailCode.aggregate({
      where,
      _sum: { attempts: true },
    });
    return (
      sentCount >= env.emailCode.dailyCap ||
      (sum.attempts ?? 0) >= env.emailCode.dailyMaxWrongGuesses
    );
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
   * Keeps the code if queueing fails: after a timeout the job may still be
   * queued, and its email must then hold a working code.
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
      throw new ServiceUnavailableError(
        "We couldn't send the code, please retry shortly",
      );
    }
  }
}

export default new EmailCodeService();
