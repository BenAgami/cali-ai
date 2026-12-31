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
import sessionService, { SESSION_USER_SELECT } from "./sessionService";

const PURPOSE = "PASSWORD_RESET";

/**
 * Users who sign in with a provider have no password to reset. Setting one
 * would let anyone who can read the email open the account.
 */
const resettableAccount = (email: string) => ({
  email: normalizeString(email),
  identities: { none: {} },
});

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
        where: resettableAccount(email),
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
   * can use this to test passwords. Using up the code, changing the password and
   * signing in happen together, so if one fails, the code still works.
   */
  async confirmReset({ email, code, newPassword }: ConfirmPasswordResetValues) {
    const account = await this.prisma.user.findUnique({
      where: resettableAccount(email),
      select: { id: true, email: true, passwordHash: true },
    });
    if (!account) throw createInvalidCodeError();

    await emailCodeService.verifyCode(account.id, PURPOSE, code, {
      shouldConsume: false,
    });
    const isUnchanged =
      account.passwordHash !== null &&
      (await bcrypt.compare(newPassword, account.passwordHash));
    if (isUnchanged) {
      throw new BadRequestError(
        "This is already your password. Choose a different one.",
        API_ERROR_CODES.PASSWORD_UNCHANGED,
      );
    }

    const passwordHash = await hashPassword(newPassword);

    const session = await this.prisma.$transaction(async (tx) => {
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

      const user = await tx.user.findUniqueOrThrow({
        where: { id: account.id },
        select: SESSION_USER_SELECT,
      });
      return sessionService.createSession(user, tx);
    });

    await this.trySendPasswordChangedNotice(account);
    return session;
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
