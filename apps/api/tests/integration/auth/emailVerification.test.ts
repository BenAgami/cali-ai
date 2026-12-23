import type { Application } from "express";
import { StatusCodes } from "http-status-codes";
import jwt from "jsonwebtoken";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import { env } from "../../../src/config/env";
import { emailQueue } from "../../../src/lib/queues";

import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { closeQueueConnections, resetEmailQueue } from "../helpers/queue";
import {
  loginUser,
  logoutUser,
  refreshToken,
  registerUser,
  registerVerifiedUser,
} from "../helpers/requestSender/authRequests";
import {
  changeUnverifiedEmail,
  confirmEmail,
  sendVerificationCode,
} from "../helpers/requestSender/emailVerificationRequests";
import {
  getMyUser,
  postMyDeletion,
} from "../helpers/requestSender/usersRequests";
import { listWorkoutPlans } from "../helpers/requestSender/workoutPlansRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

describe("/api/auth/email-verification", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  /** The code in the only queued email for this address. */
  const queuedCode = async (email: string): Promise<string> => {
    const jobs = (await emailQueue.getWaiting()).filter(
      ({ data }) => data.to === email,
    );
    expect(jobs).toHaveLength(1);
    const { variables } = jobs[0].data;
    if (!("code" in variables)) throw new Error("No code was queued");
    return variables.code;
  };

  const register = async () => {
    const dto = new RegisterUserBuilder().build();
    const response = await registerUser(app, dto);
    expect(response.status).toBe(StatusCodes.CREATED);
    const { token, refreshToken: refresh, user } = response.body.data;
    return {
      dto,
      email: dto.email!,
      token: token as string,
      refresh: refresh as string,
      user,
    };
  };

  const expectNotVerified = (response: {
    status: number;
    body: { code?: string };
  }) => {
    expect(response.status).toBe(StatusCodes.FORBIDDEN);
    expect(response.body.code).toBe(API_ERROR_CODES.EMAIL_NOT_VERIFIED);
  };

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    await resetEmailQueue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await resetEmailQueue();
    await closeQueueConnections();
    await teardownIntegrationTest(prisma);
  });

  describe("the gate", () => {
    it("unblocks a new user with the token from confirming", async () => {
      const { email, token, user } = await register();
      expect(user.isEmailVerified).toBe(false);
      expectNotVerified(await listWorkoutPlans(app, token));

      const confirmed = await confirmEmail(app, token, await queuedCode(email));

      expect(confirmed.status).toBe(StatusCodes.OK);
      expect(confirmed.body.data.user).toMatchObject({
        email,
        isEmailVerified: true,
      });
      expect(confirmed.body.data.user).not.toHaveProperty("passwordHash");
      expect(confirmed.body.data.refreshToken).toEqual(expect.any(String));

      const plans = await listWorkoutPlans(app, confirmed.body.data.token);
      expect(plans.status).toBe(StatusCodes.OK);
    });

    it("rejects a token without the claim, even for a verified user", async () => {
      const dto = new RegisterUserBuilder().build();
      const { body } = await registerVerifiedUser(app, dto);
      const oldToken = jwt.sign(
        { sub: body.data.user.uuid, role: "USER" },
        env.jwt.secret,
      );

      expectNotVerified(await listWorkoutPlans(app, oldToken));
    });

    it("keeps a user verified across login and refresh, including with an older refresh token", async () => {
      const { dto, email, token, refresh } = await register();
      const confirmed = await confirmEmail(app, token, await queuedCode(email));
      const login = await loginUser(app, dto);
      expect(login.body.data.user.isEmailVerified).toBe(true);

      for (const refreshValue of [
        confirmed.body.data.refreshToken as string,
        refresh,
      ]) {
        const refreshed = await refreshToken(app, refreshValue);
        expect(refreshed.body.data.user.isEmailVerified).toBe(true);
        const plans = await listWorkoutPlans(app, refreshed.body.data.token);
        expect(plans.status).toBe(StatusCodes.OK);
      }
    });

    it("keeps an unverified user blocked after a refresh", async () => {
      const { refresh } = await register();

      const refreshed = await refreshToken(app, refresh);

      expect(refreshed.body.data.user.isEmailVerified).toBe(false);
      expectNotVerified(await listWorkoutPlans(app, refreshed.body.data.token));
    });

    it("lets an unverified user read their profile, log out and delete the account", async () => {
      const { dto, token, refresh } = await register();

      const me = await getMyUser(app, token);
      expect(me.status).toBe(StatusCodes.OK);
      expect(me.body.data.isEmailVerified).toBe(false);
      expect(me.body.data).not.toHaveProperty("emailVerifiedAt");

      expect((await logoutUser(app, refresh)).status).toBe(StatusCodes.OK);

      const deletion = await postMyDeletion(
        app,
        { password: dto.password! },
        token,
      );
      expect(deletion.status).toBe(StatusCodes.NO_CONTENT);
    });
  });

  describe("registration", () => {
    it("succeeds when the code can't be queued", async () => {
      vi.spyOn(emailQueue, "add").mockRejectedValue(new Error("redis down"));

      const { token } = await register();

      expect((await getMyUser(app, token)).status).toBe(StatusCodes.OK);
    });
  });

  describe("POST /", () => {
    it("sends a new code after the cooldown and passes the cooldown error through", async () => {
      const { email, token, user } = await register();

      const early = await sendVerificationCode(app, token);
      expect(early.status).toBe(StatusCodes.TOO_MANY_REQUESTS);
      expect(early.body.code).toBe(API_ERROR_CODES.EMAIL_CODE_COOLDOWN);

      await prisma.emailCode.updateMany({
        where: { userId: user.id },
        data: { createdAt: new Date(Date.now() - 120_000) },
      });
      await resetEmailQueue();

      const response = await sendVerificationCode(app, token);
      expect(response.status).toBe(StatusCodes.ACCEPTED);
      const confirmed = await confirmEmail(app, token, await queuedCode(email));
      expect(confirmed.status).toBe(StatusCodes.OK);
    });
  });

  describe("POST /confirm", () => {
    it("returns the single code error for a wrong code", async () => {
      const { email, token } = await register();
      const code = await queuedCode(email);

      const response = await confirmEmail(
        app,
        token,
        code === "000000" ? "000001" : "000000",
      );

      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
      expect(response.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    });

    it("rejects a malformed code", async () => {
      const { token } = await register();

      const response = await confirmEmail(app, token, "12ab56");

      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    });
  });

  describe("PATCH /email", () => {
    it("moves verification to the new address right after sign-up", async () => {
      const { email, token } = await register();
      const oldCode = await queuedCode(email);
      const newEmail = `new-${email}`;

      const changed = await changeUnverifiedEmail(
        app,
        token,
        newEmail.toUpperCase(),
      );
      expect(changed.status).toBe(StatusCodes.OK);
      expect(changed.body.data).toEqual({ email: newEmail, isCodeSent: true });

      const newCode = await queuedCode(newEmail);
      if (oldCode !== newCode) {
        const stale = await confirmEmail(app, token, oldCode);
        expect(stale.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
      }

      const confirmed = await confirmEmail(app, token, newCode);
      expect(confirmed.status).toBe(StatusCodes.OK);
      expect(confirmed.body.data.user.email).toBe(newEmail);
    });

    it("stops the old code even when the new one can't be sent", async () => {
      const { email, token } = await register();
      const oldCode = await queuedCode(email);
      await prisma.emailCode.updateMany({
        where: { user: { email } },
        data: { attempts: env.emailCode.dailyMaxWrongGuesses },
      });

      const changed = await changeUnverifiedEmail(app, token, `new-${email}`);

      expect(changed.status).toBe(StatusCodes.OK);
      expect(changed.body.data.isCodeSent).toBe(false);
      const stale = await confirmEmail(app, token, oldCode);
      expect(stale.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
      const codes = await prisma.emailCode.findMany({
        where: { user: { email: `new-${email}` } },
      });
      expect(codes.every(({ consumedAt }) => consumedAt !== null)).toBe(true);
    });

    it("returns 409 for a taken email and keeps the old code working", async () => {
      const other = await register();
      const { email, token } = await register();

      const response = await changeUnverifiedEmail(app, token, other.email);

      expect(response.status).toBe(StatusCodes.CONFLICT);
      expect(response.body.code).toBe(API_ERROR_CODES.EMAIL_TAKEN);
      const confirmed = await confirmEmail(app, token, await queuedCode(email));
      expect(confirmed.status).toBe(StatusCodes.OK);
    });
  });

  it("returns 409 on every endpoint for a verified user", async () => {
    const dto = new RegisterUserBuilder().build();
    const { body } = await registerVerifiedUser(app, dto);
    const { token } = body.data;

    const responses = [
      await sendVerificationCode(app, token),
      await confirmEmail(app, token, "123456"),
      await changeUnverifiedEmail(app, token, `new-${dto.email}`),
    ];

    for (const response of responses) {
      expect(response.status).toBe(StatusCodes.CONFLICT);
      expect(response.body.code).toBe(API_ERROR_CODES.EMAIL_ALREADY_VERIFIED);
    }
  });
});
