import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import { accountCleanupQueue, emailQueue } from "../../../src/lib/queues";

import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { waitForLockWaiters } from "../helpers/db/lockHelper";
import {
  closeQueueConnections,
  resetAccountCleanupQueue,
  resetEmailQueue,
} from "../helpers/queue";
import {
  registerUser,
  registerVerifiedUser,
} from "../helpers/requestSender/authRequests";
import {
  patchMyProfile,
  postMyUnderageDeletion,
} from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

const NOW = new Date("2026-06-14T12:00:00.000Z");
const HOUR_MS = 60 * 60 * 1000;
const UNDERAGE = { birthDate: "2010-06-15" };

describe("POST /api/users/me/deletion/underage", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  const register = async (ageHours = 1, send = registerVerifiedUser) => {
    const response = await send(app, new RegisterUserBuilder().build());
    const { token, user } = response.body.data as {
      token: string;
      user: { uuid: string; email: string };
    };
    const { id } = await prisma.user.update({
      where: { uuid: user.uuid },
      data: { createdAt: new Date(NOW.getTime() - ageHours * HOUR_MS) },
    });
    return { id, token, ...user };
  };

  const expectKept = async (
    user: { id: number },
    response: Awaited<ReturnType<typeof postMyUnderageDeletion>>,
  ) => {
    expect(response.status).toBe(StatusCodes.FORBIDDEN);
    expect(response.body.code).toBe(
      API_ERROR_CODES.ACCOUNT_DELETION_CODE_REQUIRED,
    );
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    await resetAccountCleanupQueue();
    await resetEmailQueue();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await resetAccountCleanupQueue();
    await resetEmailQueue();
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  it("deletes a new account, and queues the file cleanup and the notice", async () => {
    const user = await register();

    const response = await postMyUnderageDeletion(app, UNDERAGE, user.token);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
    const cleanups = await accountCleanupQueue.getDelayed();
    expect(cleanups.map(({ data }) => data)).toEqual([{ userUuid: user.uuid }]);
    const notices = (await emailQueue.getWaiting()).filter(
      ({ data }) => data.template === "account-deleted",
    );
    expect(notices.map(({ data }) => data.to)).toEqual([user.email]);
  });

  it("refuses an account over 24 hours old", async () => {
    const user = await register(25);

    await expectKept(
      user,
      await postMyUnderageDeletion(app, UNDERAGE, user.token),
    );
    expect(await accountCleanupQueue.getDelayed()).toHaveLength(0);
  });

  it("refuses an account with a saved birth date", async () => {
    const user = await register();
    await patchMyProfile(app, { birthDate: "1998-04-23" }, user.token);

    await expectKept(
      user,
      await postMyUnderageDeletion(app, UNDERAGE, user.token),
    );
  });

  it("refuses a date that is old enough", async () => {
    const user = await register();

    await expectKept(
      user,
      await postMyUnderageDeletion(
        app,
        { birthDate: "2010-06-14" },
        user.token,
      ),
    );
  });

  it("refuses when a birth date is saved at the same moment", async () => {
    const user = await register();

    const pending = await prisma.$transaction(
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { birthDate: new Date("1998-04-23") },
        });
        const request = postMyUnderageDeletion(app, UNDERAGE, user.token);
        await waitForLockWaiters(prisma, 1);
        return [request];
      },
      { timeout: 10_000 },
    );

    await expectKept(user, await pending[0]);
  });

  it("returns 400 without a real date", async () => {
    const user = await register();

    for (const body of [{}, { birthDate: "2012-02-30" }]) {
      const response = await postMyUnderageDeletion(app, body, user.token);
      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    }
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
  });

  it("returns 401 without a token and 403 before the email is verified", async () => {
    const user = await register(1, registerUser);

    expect((await postMyUnderageDeletion(app, UNDERAGE)).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
    const response = await postMyUnderageDeletion(app, UNDERAGE, user.token);
    expect(response.status).toBe(StatusCodes.FORBIDDEN);
    expect(response.body.code).toBe(API_ERROR_CODES.EMAIL_NOT_VERIFIED);
  });
});
