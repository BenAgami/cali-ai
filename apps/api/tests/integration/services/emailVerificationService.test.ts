import { randomUUID } from "node:crypto";

import type { EmailCodePurpose, getPrismaClient } from "@repo/db";

import emailVerificationService from "../../../src/services/emailVerificationService";

import { closeQueueConnections } from "../helpers/queue";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("emailVerificationService.deleteExpiredUnverified (real Postgres)", () => {
  let prisma: ReturnType<typeof getPrismaClient>;

  const createUser = async ({
    ageDays,
    isVerified = false,
    codeExpiresInMs,
    codePurpose = "EMAIL_VERIFICATION",
  }: {
    ageDays: number;
    isVerified?: boolean;
    codeExpiresInMs?: number;
    codePurpose?: EmailCodePurpose;
  }) => {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        email: `${suffix}@example.com`,
        username: suffix,
        fullName: "Test User",
        passwordHash: "hash",
        createdAt: new Date(Date.now() - ageDays * DAY_MS),
        emailVerifiedAt: isVerified ? new Date() : null,
      },
    });
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: suffix,
        familyId: randomUUID(),
        expiresAt: new Date(Date.now() + DAY_MS),
      },
    });
    if (codeExpiresInMs !== undefined) {
      await prisma.emailCode.create({
        data: {
          userId: user.id,
          purpose: codePurpose,
          codeHash: suffix,
          expiresAt: new Date(Date.now() + codeExpiresInMs),
        },
      });
    }
    return user.id;
  };

  const exists = async (id: number) =>
    (await prisma.user.findUnique({ where: { id } })) !== null;

  beforeAll(async () => {
    ({ prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    await prisma.refreshToken.deleteMany();
    await prisma.emailCode.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  it("deletes an unverified account older than a week, with its rows", async () => {
    const expired = await createUser({ ageDays: 8, codeExpiresInMs: -1000 });

    await expect(
      emailVerificationService.deleteExpiredUnverified(),
    ).resolves.toBe(1);

    expect(await exists(expired)).toBe(false);
    expect(
      await prisma.refreshToken.count({ where: { userId: expired } }),
    ).toBe(0);
    expect(await prisma.emailCode.count({ where: { userId: expired } })).toBe(
      0,
    );
  });

  it("keeps verified, recent and mid-verification accounts", async () => {
    const verified = await createUser({ ageDays: 30, isVerified: true });
    const recent = await createUser({ ageDays: 6 });
    const withLiveCode = await createUser({
      ageDays: 8,
      codeExpiresInMs: 60 * 1000,
    });
    const withLiveResetCode = await createUser({
      ageDays: 8,
      codeExpiresInMs: 60 * 1000,
      codePurpose: "PASSWORD_RESET",
    });

    await expect(
      emailVerificationService.deleteExpiredUnverified(),
    ).resolves.toBe(0);

    for (const id of [verified, recent, withLiveCode, withLiveResetCode]) {
      expect(await exists(id)).toBe(true);
    }
  });
});
