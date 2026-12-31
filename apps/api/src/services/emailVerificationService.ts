import { API_ERROR_CODES, type ChangeEmailResponse } from "@repo/common";
import { getPrismaClient } from "@repo/db";
import ms from "ms";

import { env } from "../config/env";
import { ConflictError, NotFoundError } from "../errors";
import { logger } from "../lib/logger";
import { lockUserRow } from "../utils/lockUserRow";
import { normalizeString } from "../utils/normalizeString";
import {
  PrismaErrorCode,
  isPrismaKnownRequestError,
} from "../utils/prismaErrorCodes";
import { toError } from "../utils/toError";

import emailCodeService, {
  createInvalidCodeError,
  type IssueCodeOptions,
} from "./emailCodeService";
import sessionService, { SESSION_USER_SELECT } from "./sessionService";

const PURPOSE = "EMAIL_VERIFICATION";
const UNVERIFIED_ACCOUNT_LIFETIME_MS = ms("7d");

const createAlreadyVerifiedError = () =>
  new ConflictError(
    "Your email address is already verified.",
    API_ERROR_CODES.EMAIL_ALREADY_VERIFIED,
  );

export class EmailVerificationService {
  private get prisma() {
    return getPrismaClient();
  }

  async sendCode(userUuid: string): Promise<void> {
    const { id } = await this.getUnverifiedUser(userUuid);
    await emailCodeService.issueCode(id, PURPOSE);
  }

  /** For callers whose own work must succeed even if the code can't be sent. */
  async trySendCode(
    userId: number,
    options?: IssueCodeOptions,
  ): Promise<boolean> {
    try {
      await emailCodeService.issueCode(userId, PURPOSE, options);
      return true;
    } catch (error) {
      logger.error(
        { err: toError(error), userId },
        "Failed to issue the email verification code",
      );
      return false;
    }
  }

  /**
   * A code belongs to a user, not to an address. The update therefore matches
   * the address read before the code was checked, so a code sent to an old
   * address can't verify a new one.
   */
  async confirmEmail(userUuid: string, code: string) {
    const { id, email, sessionVersion } =
      await this.getUnverifiedUser(userUuid);
    await emailCodeService.verifyCode(id, PURPOSE, code);

    const { count } = await this.prisma.user.updateMany({
      where: { id, email, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    if (count === 0) throw createInvalidCodeError();

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: SESSION_USER_SELECT,
    });
    return sessionService.createSession({ ...user, sessionVersion });
  }

  /**
   * Deletes the account if nobody verified it and it has had no live code for
   * a whole code lifetime, so a signup that is still being verified is kept.
   * Codes of any purpose count, because a password reset verifies the email too.
   * The lock makes a code sent at the same moment count.
   */
  async deleteIfAbandoned(userId: number): Promise<boolean> {
    const now = Date.now();
    return this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, userId);
      const { count } = await tx.user.deleteMany({
        where: {
          id: userId,
          emailVerifiedAt: null,
          createdAt: { lt: new Date(now - ms(env.emailCode.ttl)) },
          emailCodes: { none: { expiresAt: { gt: new Date(now) } } },
        },
      });
      return count > 0;
    });
  }

  /**
   * Deletes every account still unverified a week after signup, unless a code
   * of any purpose is live, so someone verifying right now keeps theirs.
   */
  async deleteExpiredUnverified(now: Date = new Date()): Promise<number> {
    const { count } = await this.prisma.user.deleteMany({
      where: {
        emailVerifiedAt: null,
        createdAt: {
          lt: new Date(now.getTime() - UNVERIFIED_ACCOUNT_LIFETIME_MS),
        },
        emailCodes: { none: { expiresAt: { gt: now } } },
      },
    });
    return count;
  }

  /**
   * A new address skips the resend cooldown, because the code that started it
   * went to the old one. Sending the current address again doesn't.
   */
  async changeEmail(
    userUuid: string,
    newEmail: string,
  ): Promise<ChangeEmailResponse> {
    const user = await this.getUnverifiedUser(userUuid);
    const email = normalizeString(newEmail);
    const isNewEmail = email !== user.email;

    if (isNewEmail) await this.updateUnverifiedEmail(user.id, email);

    const isCodeSent = await this.trySendCode(user.id, {
      shouldSkipCooldown: isNewEmail,
    });
    return { email, isCodeSent };
  }

  private async updateUnverifiedEmail(
    userId: number,
    email: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockUserRow(tx, userId);

        const { count } = await tx.user.updateMany({
          where: { id: userId, emailVerifiedAt: null },
          data: { email },
        });
        if (count === 0) throw createAlreadyVerifiedError();

        await emailCodeService.invalidateCodes(tx, userId, PURPOSE);
        await emailCodeService.invalidateCodes(tx, userId, "PASSWORD_RESET");
        await emailCodeService.invalidateCodes(tx, userId, "ACCOUNT_DELETION");
      });
    } catch (error) {
      if (
        isPrismaKnownRequestError(error) &&
        error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw new ConflictError(
          "User with this email already exists",
          API_ERROR_CODES.EMAIL_TAKEN,
        );
      }
      throw error;
    }
  }

  private async getUnverifiedUser(
    uuid: string,
  ): Promise<{ id: number; email: string; sessionVersion: number }> {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        sessionVersion: true,
      },
    });
    if (!user) throw new NotFoundError("User not found");
    if (user.emailVerifiedAt !== null) throw createAlreadyVerifiedError();
    return user;
  }
}

export default new EmailVerificationService();
