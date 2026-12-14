import crypto from "crypto";
import { setTimeout } from "timers/promises";
import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import type { getPrismaClient } from "@repo/db";

import { RegisterUserBuilder } from "../builders/registerUserBuilder";

import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import {
  registerUser,
  refreshToken,
} from "../helpers/requestSender/authRequests";

describe("POST /api/auth/refresh", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  const refreshBoth = (token: string) =>
    Promise.all([refreshToken(app, token), refreshToken(app, token)]);

  const waitForLockWaiters = async (expected: number) => {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
        SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (waiting >= expected) return;
      await setTimeout(20);
    }
    throw new Error(`Timed out waiting for ${expected} lock waiters`);
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  it("should return new access and refresh tokens for a valid refresh token", async () => {
    const dto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, dto);
    const originalRefreshToken: string = registerRes.body.data.refreshToken;

    const response = await refreshToken(app, originalRefreshToken);

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.body.data).toHaveProperty("token");
    expect(response.body.data).toHaveProperty("refreshToken");
    expect(response.body.data.refreshToken).not.toBe(originalRefreshToken);
  });

  it("should revoke the old refresh token after rotation", async () => {
    const dto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, dto);
    const originalRefreshToken: string = registerRes.body.data.refreshToken;

    await refreshToken(app, originalRefreshToken);

    const hash = crypto
      .createHash("sha256")
      .update(originalRefreshToken)
      .digest("hex");
    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });

    expect(tokenRecord?.revokedAt).not.toBeNull();
  });

  it("should return 401 and revoke the entire family when a revoked token is reused", async () => {
    const dto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, dto);
    const originalRefreshToken: string = registerRes.body.data.refreshToken;

    const firstRefresh = await refreshToken(app, originalRefreshToken);
    expect(firstRefresh.status).toBe(StatusCodes.OK);

    const reuseResponse = await refreshToken(app, originalRefreshToken);

    expect(reuseResponse.status).toBe(StatusCodes.UNAUTHORIZED);

    const hash = crypto
      .createHash("sha256")
      .update(firstRefresh.body.data.refreshToken)
      .digest("hex");
    const newToken = await prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });
    expect(newToken?.revokedAt).not.toBeNull();
  });

  it("should let only one of two concurrent refreshes with the same token succeed and revoke the family", async () => {
    const dto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, dto);
    const originalRefreshToken: string = registerRes.body.data.refreshToken;
    const userId: number = registerRes.body.data.user.id;
    const hash = crypto
      .createHash("sha256")
      .update(originalRefreshToken)
      .digest("hex");

    // Holding a row lock on the token forces both requests to read it as live
    // and then queue on the revoke, so the race is hit on every run.
    const { pendingRefreshes } = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM refresh_tokens WHERE token_hash = ${hash} FOR UPDATE`;
        const pending = refreshBoth(originalRefreshToken);
        await waitForLockWaiters(2);
        return { pendingRefreshes: pending };
      },
      { timeout: 10_000 },
    );

    const responses = await pendingRefreshes;

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([StatusCodes.OK, StatusCodes.UNAUTHORIZED]);

    const familyTokens = await prisma.refreshToken.findMany({
      where: { userId },
    });
    expect(familyTokens).toHaveLength(2);
    expect(familyTokens.every((token) => token.revokedAt !== null)).toBe(true);
  });

  it("should return 401 for an expired refresh token", async () => {
    const dto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, dto);
    const userId: number = registerRes.body.data.user.id;

    const raw = crypto.randomBytes(32).toString("hex");
    const hash = crypto.createHash("sha256").update(raw).digest("hex");

    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hash,
        familyId: crypto.randomUUID(),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const response = await refreshToken(app, raw);

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it("should return 401 for an unknown refresh token", async () => {
    const unknownToken = crypto.randomBytes(32).toString("hex");

    const response = await refreshToken(app, unknownToken);

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it("should return 400 when refreshToken is missing", async () => {
    const response = await refreshToken(app, "");

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
  });
});
