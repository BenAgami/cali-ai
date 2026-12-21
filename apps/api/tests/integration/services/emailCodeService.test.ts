import { randomUUID } from "node:crypto";

import { API_ERROR_CODES } from "@repo/common";
import type { EmailCodePurpose, getPrismaClient } from "@repo/db";

import { env } from "../../../src/config/env";
import { getEmailTransport } from "../../../src/lib/email";
import { FakeTransport } from "../../../src/lib/email/fakeTransport";
import { emailQueue, maintenanceQueue } from "../../../src/lib/queues";
import emailCodeService from "../../../src/services/emailCodeService";
import { startWorkers, stopWorkers } from "../../../src/workers";

import { closeQueueConnections, resetEmailQueue } from "../helpers/queue";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

const PURPOSE = "EMAIL_VERIFICATION";

describe("emailCodeService (real Redis + Postgres)", () => {
  let prisma: ReturnType<typeof getPrismaClient>;
  let userId: number;

  const createUser = async () => {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        email: `${suffix}@example.com`,
        username: suffix,
        fullName: "Test User",
        passwordHash: "hash",
      },
    });
    return user.id;
  };

  /** Issues a code and reads it back from the queued email. */
  const issueCode = async (
    purpose: EmailCodePurpose = PURPOSE,
    forUserId = userId,
  ): Promise<string> => {
    await resetEmailQueue();
    await emailCodeService.issueCode(forUserId, purpose);
    const [job] = await emailQueue.getWaiting();
    const variables = job?.data.variables;
    if (!variables || !("code" in variables)) {
      throw new Error("No code was queued");
    }
    return variables.code;
  };

  const skipCooldown = () =>
    prisma.emailCode.updateMany({ data: { createdAt: new Date(0) } });

  const wrongCode = (code: string) => (code === "000000" ? "000001" : "000000");

  const verify = (
    code: string,
    purpose: EmailCodePurpose = PURPOSE,
    forUserId = userId,
  ) => emailCodeService.verifyCode(forUserId, purpose, code);

  const catchError = async (promise: Promise<void>) => {
    const error: unknown = await promise.then(
      () => undefined,
      (e: unknown) => e,
    );
    const { status, code, message } = error as Record<string, unknown>;
    return { status, code, message };
  };

  beforeAll(async () => {
    ({ prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
    await resetEmailQueue();
    userId = await createUser();
  });

  afterAll(async () => {
    await resetEmailQueue();
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  it("accepts a code once", async () => {
    const code = await issueCode();

    await expect(verify(code)).resolves.toBeUndefined();
    await expect(verify(code)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });
  });

  it("counts wrong codes and kills the code at the maximum", async () => {
    const code = await issueCode();
    const { maxAttempts } = env.emailCode;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await expect(verify(wrongCode(code))).rejects.toThrow();
      const row = await prisma.emailCode.findFirstOrThrow();
      expect(row.attempts).toBe(attempt);
    }

    await expect(verify(code)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });
  });

  it("counts every parallel wrong guess, up to the maximum", async () => {
    const code = await issueCode();
    const { maxAttempts } = env.emailCode;

    await Promise.allSettled(
      Array.from({ length: maxAttempts + 3 }, () => verify(wrongCode(code))),
    );

    const row = await prisma.emailCode.findFirstOrThrow();
    expect(row.attempts).toBe(maxAttempts);
    await expect(verify(code)).rejects.toThrow();
  });

  it("gives the same error whatever the reason", async () => {
    const otherUserId = await createUser();
    const code = await issueCode();

    const wrong = await catchError(verify(wrongCode(code)));
    const otherPurpose = await catchError(verify(code, "PASSWORD_RESET"));
    const otherUser = await catchError(verify(code, PURPOSE, otherUserId));

    await prisma.emailCode.updateMany({ data: { expiresAt: new Date() } });
    const expired = await catchError(verify(code));

    await skipCooldown();
    const nextCode = await issueCode();
    await verify(nextCode);
    const used = await catchError(verify(nextCode));

    expect(wrong.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    expect([otherPurpose, otherUser, expired, used]).toEqual([
      wrong,
      wrong,
      wrong,
      wrong,
    ]);
  });

  it("invalidates the old code when a new one is issued", async () => {
    const oldCode = await issueCode();
    await skipCooldown();
    let newCode = await issueCode();
    while (newCode === oldCode) {
      await skipCooldown();
      newCode = await issueCode();
    }

    await expect(verify(oldCode)).rejects.toThrow();
    await expect(verify(newCode)).resolves.toBeUndefined();
  });

  it("keeps codes for different purposes apart", async () => {
    const verificationCode = await issueCode("EMAIL_VERIFICATION");
    const resetCode = await issueCode("PASSWORD_RESET");

    await expect(verify(verificationCode)).resolves.toBeUndefined();
    await expect(verify(resetCode, "PASSWORD_RESET")).resolves.toBeUndefined();
  });

  it("issues only one code for parallel requests", async () => {
    const results = await Promise.allSettled([
      emailCodeService.issueCode(userId, PURPOSE),
      emailCodeService.issueCode(userId, PURPOSE),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(await emailQueue.getWaitingCount()).toBe(1);
  });

  it("lets exactly one of two parallel requests use the code", async () => {
    const code = await issueCode();

    const results = await Promise.allSettled([verify(code), verify(code)]);

    expect(results.map(({ status }) => status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
  });

  it("deletes the codes with their user", async () => {
    await issueCode();
    expect(await prisma.emailCode.count()).toBe(1);

    await prisma.user.delete({ where: { id: userId } });

    expect(await prisma.emailCode.count()).toBe(0);
  });

  it("delivers the code through the worker and keeps no job behind", async () => {
    const transport = getEmailTransport();
    if (!(transport instanceof FakeTransport)) {
      throw new Error("Tests must use the fake transport");
    }
    const code = await issueCode();
    const [job] = await emailQueue.getWaiting();

    await startWorkers();
    try {
      await vi.waitFor(
        async () => {
          expect(await emailQueue.getJob(job?.id ?? "")).toBeUndefined();
        },
        { timeout: 20_000, interval: 100 },
      );
    } finally {
      await stopWorkers();
      await maintenanceQueue.obliterate({ force: true });
    }

    const [email] = transport.sentEmails;
    expect(email?.idempotencyKey).toBe(job?.id);
    expect(email?.text).toContain(code);
  });
});
