import { randomUUID } from "node:crypto";

import bcrypt from "bcrypt";

import { API_ERROR_CODES, type ConfirmPasswordResetValues } from "@repo/common";
import { getPrismaClient } from "@repo/db";

import { BadRequestError, TooManyRequestsError } from "../errors";
import { logger } from "../lib/logger";
import { SEND_EMAIL_JOB_NAME, emailQueue } from "../lib/queues";
import { enqueueJob } from "../utils/enqueueJob";
import { hashPassword } from "../utils/hashPassword";
import { lockUserRow } from "../utils/lockUserRow";
import { normalizeString } from "../utils/normalizeString";
import { toError } from "../utils/toError";

import emailCodeService, { createInvalidCodeError } from "./emailCodeService";
import refreshTokenService from "./refreshTokenService";
import sessionService from "./sessionService";

const PURPOSE = "PASSWORD_RESET";

export class PasswordResetService {
  private get prisma() {
    return getPrismaClient();
  }

  /**
   * Never rejects and reports nothing back: the code service's errors only
   * happen for accounts that exist, so they would reveal which emails do.
   */
  async trySendCode(email: string): Promise<void> {
    let userId: number | undefined;
    try {
      const user = await this.prisma.user.findUnique({
        where: { email: normalizeString(email) },
        select: { id: true },
      });
      if (!user) return;

      userId = user.id;
      await emailCodeService.issueCode(userId, PURPOSE);
    } catch (error) {
      const details = { err: toError(error), userId };
      if (error instanceof TooManyRequestsError) {
        logger.info(details, "Password reset code not sent; limit reached");
        return;
      }
      logger.error(details, "Failed to issue the password reset code");
    }
  }

  /**
   * The password is hashed only once the code is accepted, because hashing is
   * slow and anyone can call this. The update matches the address read before
   * the code was checked, so a code sent to an old address can't verify a new
   * one.
   *
   * The current password is refused only after the code is checked, so nobody
   * can use this to test passwords. The code is used up together with the
   * password change, so it stays usable for another try if either one fails.
   */
  async confirmReset({ email, code, newPassword }: ConfirmPasswordResetValues) {
    const account = await this.prisma.user.findUnique({
      where: { email: normalizeString(email) },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!account) throw createInvalidCodeError();

    await emailCodeService.verifyCode(account.id, PURPOSE, code, {
      shouldConsume: false,
    });
    if (await bcrypt.compare(newPassword, account.passwordHash)) {
      throw new BadRequestError(
        "This is already your password. Choose a different one.",
        API_ERROR_CODES.PASSWORD_UNCHANGED,
      );
    }

    const passwordHash = await hashPassword(newPassword);

    const user = await this.prisma.$transaction(async (tx) => {
      await lockUserRow(tx, account.id);
      await emailCodeService.consumeCode(tx, account.id, PURPOSE, code);

      const { count } = await tx.user.updateMany({
        where: { id: account.id, email: account.email },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      if (count === 0) throw createInvalidCodeError();

      await tx.user.updateMany({
        where: { id: account.id, emailVerifiedAt: null },
        data: { emailVerifiedAt: new Date() },
      });
      await refreshTokenService.revokeAllTokens(tx, account.id);

      return tx.user.findUniqueOrThrow({
        where: { id: account.id },
        omit: { passwordHash: true },
      });
    });

    await this.trySendPasswordChangedNotice(user);
    return sessionService.createSession(user);
  }

  private async trySendPasswordChangedNotice({
    id,
    email,
  }: {
    id: number;
    email: string;
  }): Promise<void> {
    try {
      await enqueueJob(
        emailQueue,
        SEND_EMAIL_JOB_NAME,
        { to: email, template: "password-changed", variables: {} },
        `email-${randomUUID()}`,
      );
    } catch (error) {
      logger.error(
        { err: toError(error), userId: id },
        "Failed to enqueue the password changed notice",
      );
    }
  }
}

export default new PasswordResetService();
