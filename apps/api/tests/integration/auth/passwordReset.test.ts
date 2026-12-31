import crypto from "crypto";
import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import { env } from "../../../src/config/env";
import { emailQueue } from "../../../src/lib/queues";
import emailCodeService from "../../../src/services/emailCodeService";
import refreshTokenService from "../../../src/services/refreshTokenService";

import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { waitForLockWaiters } from "../helpers/db/lockHelper";
import { closeQueueConnections, resetEmailQueue } from "../helpers/queue";
import {
  loginUser,
  refreshToken,
  registerUser,
  registerVerifiedUser,
} from "../helpers/requestSender/authRequests";
import { changeUnverifiedEmail } from "../helpers/requestSender/emailVerificationRequests";
import {
  confirmPasswordReset,
  requestPasswordReset,
} from "../helpers/requestSender/passwordResetRequests";
import { getMyUser } from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import {
  expectOnlySessionFields,
  PERSONAL_DETAILS,
} from "../helpers/sessionUser";

const NEW_PASSWORD = "BrandNewPassword456!";

type Session = { token: string; refreshToken: string };

describe("/api/auth/password-reset", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  const createUser = async (register = registerVerifiedUser) => {
    const dto = new RegisterUserBuilder().build();
    const { status, body } = await register(app, dto);
    expect(status).toBe(StatusCodes.CREATED);
    return {
      email: dto.email!,
      password: dto.password!,
      userId: body.data.user.id as number,
      session: body.data as Session,
    };
  };

  const login = async (email: string, password: string): Promise<Session> => {
    const response = await loginUser(app, { email, password });
    expect(response.status).toBe(StatusCodes.OK);
    return response.body.data as Session;
  };

  const findResetCodes = (userId: number) =>
    prisma.emailCode.findMany({ where: { userId, purpose: "PASSWORD_RESET" } });

  const queuedCode = async (
    email: string,
    template: "password-reset-code" | "verification-code",
  ): Promise<string> => {
    const jobs = (await emailQueue.getWaiting()).filter(
      ({ data }) => data.to === email && data.template === template,
    );
    expect(jobs).toHaveLength(1);
    const { variables } = jobs[0].data;
    if (!("code" in variables)) throw new Error("No code was queued");
    return variables.code;
  };

  /** The code is sent after the response, so this waits for it. */
  const requestCode = async (email: string): Promise<string> => {
    const response = await requestPasswordReset(app, email);
    expect(response.status).toBe(StatusCodes.ACCEPTED);
    return vi.waitFor(() => queuedCode(email, "password-reset-code"), 5000);
  };

  const reset = (email: string, code: string, newPassword = NEW_PASSWORD) =>
    confirmPasswordReset(app, { email, code, newPassword });

  const expectSignedOut = async (session: Session) => {
    expect((await getMyUser(app, session.token)).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
    expect((await refreshToken(app, session.refreshToken)).status).toBe(
      StatusCodes.UNAUTHORIZED,
    );
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    await resetEmailQueue();
  });

  afterAll(async () => {
    await resetEmailQueue();
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  describe("POST /", () => {
    it("answers the same for a known and an unknown email", async () => {
      const { email, userId } = await createUser();
      const codeCountBefore = await prisma.emailCode.count();

      const unknown = await requestPasswordReset(app, `unknown-${email}`);
      const known = await requestPasswordReset(app, email.toUpperCase());

      expect(known.status).toBe(StatusCodes.ACCEPTED);
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      await vi.waitFor(async () => {
        expect(await findResetCodes(userId)).toHaveLength(1);
      }, 5000);
      expect(await prisma.emailCode.count()).toBe(codeCountBefore + 1);
    });

    it("answers the same during the cooldown and sends no new code", async () => {
      const { email, userId } = await createUser();
      const first = await requestPasswordReset(app, email);
      const code = await vi.waitFor(
        () => queuedCode(email, "password-reset-code"),
        5000,
      );
      const issueCode = vi.spyOn(emailCodeService, "issueCode");

      const second = await requestPasswordReset(app, email);

      expect(second.status).toBe(first.status);
      expect(second.body).toEqual(first.body);
      await vi.waitFor(() => {
        expect(issueCode.mock.settledResults[0]).toMatchObject({
          type: "rejected",
          value: { code: API_ERROR_CODES.EMAIL_CODE_COOLDOWN },
        });
      }, 5000);
      expect(await findResetCodes(userId)).toHaveLength(1);
      expect(await queuedCode(email, "password-reset-code")).toBe(code);
    });
  });

  describe("POST /confirm", () => {
    it("replaces the password and queues the notice", async () => {
      const { email, password } = await createUser();
      await prisma.user.update({ where: { email }, data: PERSONAL_DETAILS });

      const response = await reset(email, await requestCode(email));

      expect(response.status).toBe(StatusCodes.OK);
      expect(response.body.data.user).toMatchObject({
        email,
        isEmailVerified: true,
      });
      expectOnlySessionFields(response.body.data.user);
      expect((await loginUser(app, { email, password })).status).toBe(
        StatusCodes.UNAUTHORIZED,
      );
      await login(email, NEW_PASSWORD);

      const notices = (await emailQueue.getWaiting()).filter(
        ({ data }) => data.template === "password-changed",
      );
      expect(notices.map(({ data }) => data.to)).toEqual([email]);
    });

    it("signs out every other session at once, and keeps the returned one", async () => {
      const { email, password } = await createUser();
      const sessions = [
        await login(email, password),
        await login(email, password),
      ];

      const response = await reset(email, await requestCode(email));
      const current = response.body.data as Session;

      for (const session of sessions) await expectSignedOut(session);
      expect((await getMyUser(app, current.token)).status).toBe(StatusCodes.OK);
      const refreshed = await refreshToken(app, current.refreshToken);
      expect(refreshed.status).toBe(StatusCodes.OK);
      expect((await getMyUser(app, refreshed.body.data.token)).status).toBe(
        StatusCodes.OK,
      );
    });

    it("returns one error for a wrong, expired, verification or unknown-email code", async () => {
      const wrong = await createUser();
      const wrongCode = await requestCode(wrong.email);
      const expired = await createUser();
      const expiredCode = await requestCode(expired.email);
      await prisma.emailCode.updateMany({
        where: { userId: expired.userId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const unverified = await createUser(registerUser);
      const verificationCode = await queuedCode(
        unverified.email,
        "verification-code",
      );

      const responses = [
        await reset(wrong.email, wrongCode === "000000" ? "000001" : "000000"),
        await reset(expired.email, expiredCode),
        await reset(unverified.email, verificationCode),
        await reset(`unknown-${wrong.email}`, "123456"),
      ];

      for (const { status, body } of responses) {
        expect(status).toBe(StatusCodes.BAD_REQUEST);
        expect(body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
        expect(body.message).toBe(responses[0].body.message);
      }
      const [{ attempts }] = await findResetCodes(wrong.userId);
      expect(attempts).toBe(1);
    });

    it("refuses the current password, then accepts another with the same code", async () => {
      const { email, password, session } = await createUser();
      const code = await requestCode(email);

      const unchanged = await reset(email, code, password);

      expect(unchanged.status).toBe(StatusCodes.BAD_REQUEST);
      expect(unchanged.body.code).toBe(API_ERROR_CODES.PASSWORD_UNCHANGED);
      expect((await getMyUser(app, session.token)).status).toBe(StatusCodes.OK);
      expect((await reset(email, code)).status).toBe(StatusCodes.OK);
    });

    it("doesn't reveal the current password without a valid code", async () => {
      const { email, password } = await createUser();
      const code = await requestCode(email);
      const wrongCode = code === "000000" ? "000001" : "000000";

      const response = await reset(email, wrongCode, password);

      expect(response.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    });

    it("blocks an IP before its wrong guesses stop the code from working", async () => {
      const { email } = await createUser();
      const code = await requestCode(email);
      const wrongCode = code === "000000" ? "000001" : "000000";

      // The limiters are off under `test`.
      const { runtimeEnv } = env;
      env.runtimeEnv = "development";
      try {
        for (let guess = 0; guess < 4; guess++) {
          expect((await reset(email, wrongCode)).status).toBe(
            StatusCodes.BAD_REQUEST,
          );
        }
        expect((await reset(email, wrongCode)).status).toBe(
          StatusCodes.TOO_MANY_REQUESTS,
        );
      } finally {
        env.runtimeEnv = runtimeEnv;
      }

      expect((await reset(email, code)).status).toBe(StatusCodes.OK);
    });

    it("rejects a code that was already used", async () => {
      const { email } = await createUser();
      const code = await requestCode(email);
      expect((await reset(email, code)).status).toBe(StatusCodes.OK);

      const again = await reset(email, code);

      expect(again.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    });

    it.for([
      ["password change", "revokeAllTokens"],
      ["sign-in", "createRefreshToken"],
    ] as const)(
      "keeps the old password and the code when the %s fails",
      async ([_label, method]) => {
        const { email, password } = await createUser();
        const code = await requestCode(email);
        vi.spyOn(refreshTokenService, method).mockRejectedValueOnce(
          new Error("database down"),
        );

        const failed = await reset(email, code);

        expect(failed.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
        await login(email, password);
        expect((await reset(email, code)).status).toBe(StatusCodes.OK);
      },
    );

    it("lets exactly one of two parallel resets use the code", async () => {
      const { email } = await createUser();
      const code = await requestCode(email);

      const responses = await Promise.all([
        reset(email, code),
        reset(email, code, "AnotherPassword789!"),
      ]);

      expect(responses.map(({ status }) => status).sort()).toEqual([
        StatusCodes.OK,
        StatusCodes.BAD_REQUEST,
      ]);
    });

    it("verifies the email of an unverified user", async () => {
      const { email, userId } = await createUser(registerUser);

      const response = await reset(email, await requestCode(email));

      expect(response.body.data.user.isEmailVerified).toBe(true);
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
      });
      expect(user.emailVerifiedAt).not.toBeNull();
    });

    it("can't verify an address that the code wasn't sent to", async () => {
      const { email, userId, session } = await createUser(registerUser);
      const code = await requestCode(email);
      const victimEmail = `victim-${email}`;
      const changed = await changeUnverifiedEmail(
        app,
        session.token,
        victimEmail,
      );
      expect(changed.status).toBe(StatusCodes.OK);

      const response = await reset(victimEmail, code);

      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
      expect(response.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
      });
      expect(user).toMatchObject({ email: victimEmail, emailVerifiedAt: null });
    });

    it("leaves no usable token from a refresh that runs at the same time", async () => {
      const { email, session } = await createUser();
      const code = await requestCode(email);
      const hash = crypto
        .createHash("sha256")
        .update(session.refreshToken)
        .digest("hex");

      // Holding the token's row stops the refresh halfway, after it has taken
      // the user's lock. The reset then has to wait for it.
      const { pendingRefresh, pendingReset } = await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM refresh_tokens WHERE token_hash = ${hash} FOR UPDATE`;
          const pendingRefresh = refreshToken(app, session.refreshToken);
          await waitForLockWaiters(prisma, 1);
          const pendingReset = reset(email, code);
          await waitForLockWaiters(prisma, 2);
          return { pendingRefresh, pendingReset };
        },
        { timeout: 15_000 },
      );
      const refreshed = await pendingRefresh;
      const response = await pendingReset;

      expect(refreshed.status).toBe(StatusCodes.OK);
      expect(response.status).toBe(StatusCodes.OK);
      await expectSignedOut(refreshed.body.data as Session);
    });
  });
});
