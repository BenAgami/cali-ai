import { randomUUID } from "node:crypto";

import { StatusCodes } from "http-status-codes";
import ms from "ms";

import { API_ERROR_CODES } from "@repo/common";
import type { EmailCodePurpose, getPrismaClient } from "@repo/db";

import { env } from "../../../src/config/env";
import { getEmailTransport } from "../../../src/lib/email";
import { FakeTransport } from "../../../src/lib/email/fakeTransport";
import { EmailSendError } from "../../../src/lib/email/types";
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

  const queuedCode = async (): Promise<string> => {
    const [job] = await emailQueue.getWaiting();
    const variables = job?.data.variables;
    if (!variables || !("code" in variables)) {
      throw new Error("No code was queued");
    }
    return variables.code;
  };

  /** Issues a code and reads it back from the queued email. */
  const issueCode = async (
    purpose: EmailCodePurpose = PURPOSE,
    forUserId = userId,
  ): Promise<string> => {
    await resetEmailQueue();
    await emailCodeService.issueCode(forUserId, purpose);
    return queuedCode();
  };

  const setCodeAge = (ageMs: number) =>
    prisma.emailCode.updateMany({
      data: { createdAt: new Date(Date.now() - ageMs) },
    });

  const skipCooldown = () => setCodeAge(ms(env.emailCode.resendCooldown));

  /** Runs the workers until the queue has no email job left. */
  const processEmails = async () => {
    await startWorkers();
    try {
      await vi.waitFor(
        async () => {
          const counts = await emailQueue.getJobCounts();
          expect(Object.values(counts).every((count) => count === 0)).toBe(
            true,
          );
        },
        { timeout: 20_000, interval: 100 },
      );
    } finally {
      await stopWorkers();
      await maintenanceQueue.obliterate({ force: true });
    }
  };

  const failSends = () =>
    vi
      .spyOn(getEmailTransport(), "send")
      .mockRejectedValue(new EmailSendError("quota exceeded", false));

  const newestCodeId = async () => {
    const { id } = await prisma.emailCode.findFirstOrThrow({
      orderBy: { id: "desc" },
    });
    return id;
  };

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

  afterEach(() => {
    vi.restoreAllMocks();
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

  it("doesn't fall back to an earlier code once the newest is used", async () => {
    const oldCode = await issueCode();
    await skipCooldown();
    const newCode = await issueCode();
    await verify(newCode);

    await expect(verify(oldCode)).rejects.toThrow();
  });

  it("caps the emails sent per purpose in 24 hours", async () => {
    for (let sent = 0; sent < env.emailCode.dailyCap; sent++) {
      await issueCode();
      await emailCodeService.markCodeSent(await newestCodeId());
      await skipCooldown();
    }

    await expect(
      emailCodeService.issueCode(userId, PURPOSE),
    ).rejects.toMatchObject({
      code: API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED,
    });
    await expect(issueCode("PASSWORD_RESET")).resolves.toBeDefined();

    await setCodeAge(ms("25h"));
    await expect(issueCode()).resolves.toBeDefined();
    expect(await prisma.emailCode.count({ where: { purpose: PURPOSE } })).toBe(
      1,
    );
  });

  it("doesn't count failed or skipped emails towards the cap", async () => {
    const send = failSends();
    for (let issued = 0; issued <= env.emailCode.dailyCap; issued++) {
      await emailCodeService.issueCode(userId, PURPOSE);
      await skipCooldown();
    }

    await processEmails();

    expect(send).toHaveBeenCalledTimes(1);
    await expect(issueCode()).resolves.toBeDefined();
  });

  it("limits wrong guesses across codes in 24 hours, even if no email is sent", async () => {
    const { maxAttempts, dailyMaxWrongGuesses } = env.emailCode;
    for (let guesses = 0; guesses < dailyMaxWrongGuesses; ) {
      const code = await issueCode();
      for (let attempt = 0; attempt < maxAttempts; attempt++, guesses++) {
        await expect(verify(wrongCode(code))).rejects.toThrow();
      }
      await skipCooldown();
    }

    await expect(
      emailCodeService.issueCode(userId, PURPOSE),
    ).rejects.toMatchObject({
      code: API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED,
    });
    await expect(issueCode("PASSWORD_RESET")).resolves.toBeDefined();

    await setCodeAge(ms("25h"));
    await expect(issueCode()).resolves.toBeDefined();
  });

  it("accepts a code that was queued although queueing reported a failure", async () => {
    const oldCode = await issueCode();
    await resetEmailQueue();
    await skipCooldown();
    const add = emailQueue.add.bind(emailQueue);
    vi.spyOn(emailQueue, "add").mockImplementationOnce(async (...args) => {
      await add(...args);
      throw new Error("timed out");
    });

    await expect(
      emailCodeService.issueCode(userId, PURPOSE),
    ).rejects.toMatchObject({ status: StatusCodes.SERVICE_UNAVAILABLE });

    await expect(verify(oldCode)).rejects.toThrow();
    await expect(verify(await queuedCode())).resolves.toBeUndefined();
  });

  it("treats a replaced, expired, used or deleted code as inactive", async () => {
    await issueCode();
    const replacedId = await newestCodeId();
    expect(await emailCodeService.isCodeActive(replacedId)).toBe(true);

    await skipCooldown();
    const usedCode = await issueCode();
    const usedId = await newestCodeId();
    expect(await emailCodeService.isCodeActive(replacedId)).toBe(false);
    expect(await emailCodeService.isCodeActive(usedId)).toBe(true);
    await verify(usedCode);
    expect(await emailCodeService.isCodeActive(usedId)).toBe(false);

    await skipCooldown();
    await issueCode();
    const expiredId = await newestCodeId();
    await prisma.emailCode.updateMany({ data: { expiresAt: new Date() } });
    expect(await emailCodeService.isCodeActive(expiredId)).toBe(false);

    await prisma.emailCode.deleteMany();
    expect(await emailCodeService.isCodeActive(expiredId)).toBe(false);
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

  it("keeps the code, its guesses and the cooldown when its email fails", async () => {
    const code = await issueCode();
    await expect(verify(wrongCode(code))).rejects.toThrow();
    failSends();

    await processEmails();

    const row = await prisma.emailCode.findFirstOrThrow();
    expect(row).toMatchObject({ attempts: 1, sentAt: null });
    await expect(
      emailCodeService.issueCode(userId, PURPOSE),
    ).rejects.toMatchObject({ code: API_ERROR_CODES.EMAIL_CODE_COOLDOWN });
    await expect(verify(code)).resolves.toBeUndefined();
  });

  it("delivers the code through the worker and keeps no job behind", async () => {
    const transport = getEmailTransport();
    if (!(transport instanceof FakeTransport)) {
      throw new Error("Tests must use the fake transport");
    }
    const code = await issueCode();
    const [job] = await emailQueue.getWaiting();

    await processEmails();

    expect(await emailQueue.getJob(job?.id ?? "")).toBeUndefined();
    const row = await prisma.emailCode.findFirstOrThrow();
    expect(row.sentAt).toBeInstanceOf(Date);
    const [email] = transport.sentEmails;
    expect(email?.idempotencyKey).toBe(job?.id);
    expect(email?.text).toContain(code);
  });
});
