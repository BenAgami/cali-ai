import { randomUUID } from "node:crypto";

import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import ms from "ms";

import {
  API_ERROR_CODES,
  isBelowMinimumAge,
  type DeleteAccountValues,
  type DeleteUnderageAccountValues,
} from "@repo/common";
import { getPrismaClient, type Prisma } from "@repo/db";

import { env } from "../config/env";
import {
  ForbiddenError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../errors";
import { logger } from "../lib/logger";
import {
  ACCOUNT_CLEANUP_JOB_NAME,
  SEND_EMAIL_JOB_NAME,
  accountCleanupQueue,
  emailQueue,
} from "../lib/queues";
import { r2Client } from "../lib/r2";
import { avatarKeyPrefix } from "../utils/avatarKeyPrefix";
import { enqueueJob } from "../utils/enqueueJob";
import { getUserIdByUuid } from "../utils/getUserIdByUuid";
import { lockUserRow } from "../utils/lockUserRow";
import { toError } from "../utils/toError";

import emailCodeService from "./emailCodeService";

const PURPOSE = "ACCOUNT_DELETION";

/** Must stay below the app's timeout for this request. */
const DELETION_TIMEOUT_MS = 20_000;

/** How long a new account can be deleted for its age without a code. */
const UNDERAGE_DELETION_WINDOW_MS = ms("24h");

type DeletableUser = { id: number; uuid: string; email: string };

export class AccountDeletionService {
  private get prisma() {
    return getPrismaClient();
  }

  async sendCode(userUuid: string): Promise<void> {
    const userId = await getUserIdByUuid(this.prisma, userUuid);
    await emailCodeService.issueCode(userId, PURPOSE);
  }

  async deleteAccount(
    userUuid: string,
    { code }: DeleteAccountValues,
  ): Promise<void> {
    const user = await this.getDeletableUser(userUuid);

    await emailCodeService.verifyCode(user.id, PURPOSE, code, {
      shouldConsume: false,
    });
    await this.deleteUser(user, (tx) =>
      emailCodeService.consumeCode(tx, user.id, PURPOSE, code),
    );
  }

  /**
   * Deletes a new account without a code, for a person below the minimum age.
   * The first check keeps a refused request from queueing a cleanup job.
   */
  async deleteUnderageAccount(
    userUuid: string,
    { birthDate }: DeleteUnderageAccountValues,
  ): Promise<void> {
    const user = await this.getDeletableUser(userUuid);

    await this.assertUnderageDeletion(this.prisma, user.id, birthDate);
    await this.deleteUser(user, (tx) =>
      this.assertUnderageDeletion(tx, user.id, birthDate),
    );
  }

  /** Deletes every file the user uploaded; throws if any of them remains. */
  async deleteUserFiles(userUuid: string): Promise<number> {
    let deletedCount = 0;
    let continuationToken: string | undefined;

    do {
      const page: ListObjectsV2CommandOutput = await r2Client.send(
        new ListObjectsV2Command({
          Bucket: env.r2.bucketName,
          Prefix: avatarKeyPrefix(userUuid),
          ContinuationToken: continuationToken,
        }),
      );

      const objects = (page.Contents ?? []).map(({ Key }) => ({ Key }));
      if (objects.length > 0) {
        const { Errors: errors = [] } = await r2Client.send(
          new DeleteObjectsCommand({
            Bucket: env.r2.bucketName,
            Delete: { Objects: objects, Quiet: true },
          }),
        );
        if (errors.length > 0) {
          throw new Error(
            `Failed to delete ${errors.length} file(s): ${errors[0]?.Code ?? "unknown error"}`,
          );
        }
        deletedCount += objects.length;
      }

      continuationToken = page.NextContinuationToken;
    } while (continuationToken);

    return deletedCount;
  }

  private async getDeletableUser(userUuid: string): Promise<DeletableUser> {
    const user = await this.prisma.user.findUnique({
      where: { uuid: userUuid },
      select: { id: true, uuid: true, email: true },
    });
    if (!user) throw new UnauthorizedError("Invalid token");
    return user;
  }

  /**
   * Queues the avatar cleanup job before deleting the user, so a crash in
   * between can't orphan the images. The job skips users that still exist.
   * `confirm` runs under the user's row lock and throws to keep the account.
   */
  private async deleteUser(
    user: DeletableUser,
    confirm: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    await this.enqueueCleanup(user.uuid);

    await this.prisma.$transaction(
      async (tx) => {
        await lockUserRow(tx, user.id);
        await confirm(tx);
        await tx.user.delete({ where: { id: user.id } });
      },
      { timeout: DELETION_TIMEOUT_MS },
    );
    logger.info({ userUuid: user.uuid }, "Account deleted");

    await this.trySendDeletedNotice(user.uuid, user.email);
  }

  private async assertUnderageDeletion(
    client: Prisma.TransactionClient,
    userId: number,
    birthDate: string,
  ): Promise<void> {
    const now = new Date();
    const user = await client.user.findUnique({
      where: { id: userId },
      select: { birthDate: true, createdAt: true },
    });

    const isNewAccount =
      user !== null &&
      now.getTime() - user.createdAt.getTime() < UNDERAGE_DELETION_WINDOW_MS;
    const canDelete =
      isNewAccount &&
      user.birthDate === null &&
      isBelowMinimumAge(birthDate, now);

    if (!canDelete) {
      throw new ForbiddenError(
        "Confirm deleting this account with an emailed code.",
        API_ERROR_CODES.ACCOUNT_DELETION_CODE_REQUIRED,
      );
    }
  }

  /**
   * The job ID is unique per request: with the user's UUID, a job left over
   * from a deletion that failed halfway would block the next one.
   */
  private async enqueueCleanup(userUuid: string): Promise<void> {
    try {
      await enqueueJob(
        accountCleanupQueue,
        ACCOUNT_CLEANUP_JOB_NAME,
        { userUuid },
        `account-cleanup-${randomUUID()}`,
      );
    } catch (error) {
      logger.error(
        { err: toError(error), userUuid },
        "Failed to enqueue account cleanup job",
      );
      throw new ServiceUnavailableError(
        "Account deletion is unavailable, please retry shortly",
      );
    }
  }

  private async trySendDeletedNotice(
    userUuid: string,
    email: string,
  ): Promise<void> {
    try {
      await enqueueJob(
        emailQueue,
        SEND_EMAIL_JOB_NAME,
        { to: email, template: "account-deleted", variables: {} },
        `email-${randomUUID()}`,
      );
    } catch (error) {
      logger.error(
        { err: toError(error), userUuid },
        "Failed to enqueue the account deleted notice",
      );
    }
  }
}

export default new AccountDeletionService();
