import { randomUUID } from "node:crypto";

import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import bcrypt from "bcrypt";

import { API_ERROR_CODES, type DeleteAccountValues } from "@repo/common";
import { getPrismaClient } from "@repo/db";

import { env } from "../config/env";
import {
  ForbiddenError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../errors";
import { logger } from "../lib/logger";
import { ACCOUNT_CLEANUP_JOB_NAME, accountCleanupQueue } from "../lib/queue";
import { r2Client } from "../lib/r2";
import { avatarKeyPrefix } from "../utils/avatarKeyPrefix";
import { toError } from "../utils/toError";
import { withTimeout } from "../utils/withTimeout";

const ENQUEUE_TIMEOUT_MS = 5_000;

export class AccountDeletionService {
  private get prisma() {
    return getPrismaClient();
  }

  /**
   * Queues the avatar cleanup job before deleting the user, so a crash in
   * between can't orphan the images. The job skips users that still exist.
   */
  async deleteAccount(
    userUuid: string,
    { password }: DeleteAccountValues,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { uuid: userUuid },
      select: { passwordHash: true },
    });
    if (!user) throw new UnauthorizedError("Invalid token");

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new ForbiddenError(
        "Incorrect password",
        API_ERROR_CODES.INCORRECT_PASSWORD,
      );
    }

    await this.enqueueCleanup(userUuid);
    await this.prisma.user.deleteMany({ where: { uuid: userUuid } });

    logger.info({ userUuid }, "Account deleted");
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

  /**
   * The job ID is unique per request: with the user's UUID, a job left over
   * from a deletion that failed halfway would block the next one.
   */
  private async enqueueCleanup(userUuid: string): Promise<void> {
    try {
      await withTimeout(
        accountCleanupQueue.add(
          ACCOUNT_CLEANUP_JOB_NAME,
          { userUuid },
          { jobId: `account-cleanup-${randomUUID()}` },
        ),
        ENQUEUE_TIMEOUT_MS,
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
}

export default new AccountDeletionService();
