import { once } from "node:events";

import type { Application } from "express";
import { StatusCodes } from "http-status-codes";
import { createRemoteJWKSet } from "jose";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import { oidcProviders } from "../../../src/lib/oidc/providers";
import { emailQueue } from "../../../src/lib/queues";
import { redisConnection } from "../../../src/lib/redis";
import emailCodeService from "../../../src/services/emailCodeService";
import passwordResetService from "../../../src/services/passwordResetService";
import refreshTokenService from "../../../src/services/refreshTokenService";

import {
  createIdTokenIssuer,
  TEST_AUDIENCE,
} from "../../unit/helpers/idTokenIssuer";
import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { startJwksServer } from "../helpers/jwksServer";
import { closeQueueConnections, resetEmailQueue } from "../helpers/queue";
import {
  createNonce,
  loginUser,
  logoutUser,
  refreshToken,
  registerUser,
  socialLogin,
} from "../helpers/requestSender/authRequests";
import { confirmPasswordReset } from "../helpers/requestSender/passwordResetRequests";
import {
  getMyUser,
  postMyDeletion,
  postMyDeletionCode,
} from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

describe("POST /api/auth/social", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;
  let issuer: Awaited<ReturnType<typeof createIdTokenIssuer>>;
  let jwksServer: Awaited<ReturnType<typeof startJwksServer>>;

  beforeAll(async () => {
    issuer = await createIdTokenIssuer();
    jwksServer = await startJwksServer(issuer.jwks);
    oidcProviders.GOOGLE.audiences = [TEST_AUDIENCE];
    oidcProviders.GOOGLE.getKey = createRemoteJWKSet(jwksServer.url);

    ({ app, prisma } = await setupIntegrationTest());
    if (redisConnection.status !== "ready") {
      await once(redisConnection, "ready");
    }
    await resetEmailQueue();
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
    await closeQueueConnections();
    await jwksServer.close();
  });

  const fetchNonce = async (): Promise<string> => {
    const response = await createNonce(app);
    expect(response.status).toBe(StatusCodes.CREATED);
    return response.body.data.nonce;
  };

  const signToken = async (claims: Record<string, unknown>) =>
    issuer.sign({
      claims: {
        nonce: await fetchNonce(),
        email_verified: true,
        name: "Test User",
        ...claims,
      },
    });

  const signIn = async (claims: Record<string, unknown>) =>
    socialLogin(app, { provider: "GOOGLE", idToken: await signToken(claims) });

  const findQueuedCode = async (
    email: string,
    template: "deletion-code" | "password-reset-code",
  ): Promise<string> => {
    const job = (await emailQueue.getWaiting()).find(
      ({ data }) => data.to === email && data.template === template,
    );
    if (!job || !("code" in job.data.variables)) {
      throw new Error("No code was queued");
    }
    return job.data.variables.code;
  };

  it("signs up a new user whose session can be used, refreshed and ended", async () => {
    const response = await signIn({ sub: "new-1", email: "New.1@Example.com" });

    expect(response.status).toBe(StatusCodes.OK);
    const {
      user,
      token,
      refreshToken: rawToken,
      isNewUser,
    } = response.body.data;
    expect(isNewUser).toBe(true);
    expect(user).toMatchObject({
      email: "new.1@example.com",
      fullName: "Test User",
      isEmailVerified: true,
    });
    expect(user).not.toHaveProperty("passwordHash");

    const profile = await getMyUser(app, token);
    expect(profile.status).toBe(StatusCodes.OK);
    expect(profile.body.data.hasPassword).toBe(false);
    expect(profile.body.data).not.toHaveProperty("passwordHash");

    const refreshed = await refreshToken(app, rawToken);
    expect(refreshed.status).toBe(StatusCodes.OK);

    const newRawToken = refreshed.body.data.refreshToken;
    await logoutUser(app, newRawToken);
    const afterLogout = await refreshToken(app, newRawToken);
    expect(afterLogout.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it("finds a returning user whose provider email changed or is missing", async () => {
    const first = await signIn({ sub: "back-1", email: "back1@example.com" });

    const changed = await signIn({ sub: "back-1", email: "other@example.com" });
    const missing = await signIn({ sub: "back-1" });

    for (const response of [changed, missing]) {
      expect(response.status).toBe(StatusCodes.OK);
      expect(response.body.data.isNewUser).toBe(false);
      expect(response.body.data.user).toEqual(first.body.data.user);
    }
  });

  it("refuses to link an account that has the same email", async () => {
    const dto = new RegisterUserBuilder().setEmail("taken@example.com").build();
    await registerUser(app, dto);

    const response = await signIn({
      sub: "conflict-1",
      email: "Taken@example.com",
    });

    expect(response.status).toBe(StatusCodes.CONFLICT);
    expect(response.body.code).toBe(API_ERROR_CODES.ACCOUNT_EXISTS);
    await expect(
      prisma.userIdentity.count({ where: { providerUserId: "conflict-1" } }),
    ).resolves.toBe(0);
  });

  it("replaces an abandoned, unverified signup with the same email", async () => {
    const email = "abandoned@example.com";
    const dto = new RegisterUserBuilder().setEmail(email).build();
    const registered = await registerUser(app, dto);
    const { id } = registered.body.data.user;
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await prisma.user.update({ where: { id }, data: { createdAt: past } });
    await prisma.emailCode.updateMany({
      where: { userId: id },
      data: { expiresAt: past },
    });

    const response = await signIn({ sub: "abandoned-1", email });

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.body.data.isNewUser).toBe(true);
    await expect(prisma.user.count({ where: { id } })).resolves.toBe(0);
  });

  it.for([
    ["missing", {}],
    ["unverified", { email: "unverified@example.com", email_verified: false }],
  ] as const)(
    "refuses to sign up a user whose email is %s",
    async ([_label, claims]) => {
      const userCount = await prisma.user.count();

      const response = await signIn({ sub: "no-email-1", ...claims });

      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
      expect(response.body.code).toBe(API_ERROR_CODES.EMAIL_REQUIRED);
      await expect(prisma.user.count()).resolves.toBe(userCount);
    },
  );

  it("creates one user for simultaneous first sign-ins", async () => {
    const claims = { sub: "race-1", email: "race1@example.com" };
    const idTokens = await Promise.all(
      Array.from({ length: 5 }, () => signToken(claims)),
    );

    const responses = await Promise.all(
      idTokens.map((idToken) =>
        socialLogin(app, { provider: "GOOGLE", idToken }),
      ),
    );

    expect(responses.map(({ status }) => status)).toEqual(
      idTokens.map(() => StatusCodes.OK),
    );
    const uuids = responses.map(({ body }) => body.data.user.uuid as string);
    expect(new Set(uuids).size).toBe(1);
  });

  it("accepts a token only once", async () => {
    const credential = {
      provider: "GOOGLE",
      idToken: await signToken({ sub: "once-1", email: "once1@example.com" }),
    } as const;

    const first = await socialLogin(app, credential);
    const second = await socialLogin(app, credential);

    expect(first.status).toBe(StatusCodes.OK);
    expect(second.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it("rejects a nonce we never issued", async () => {
    const response = await signIn({
      sub: "nonce-1",
      email: "nonce1@example.com",
      nonce: "made-up",
    });

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it.for([
    ["José", "José"],
    ["יוסי כהן", "יוסי כהן"],
    [undefined, "name"],
  ] as const)("accepts the provider name %s", async ([name, expected]) => {
    const suffix = name ? encodeURIComponent(name).replace(/%/g, "") : "none";
    const response = await signIn({
      sub: `name-${suffix}`,
      email: name ? `${suffix}@example.com` : "name@example.com",
      name,
    });

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.body.data.user.fullName).toBe(expected);
  });

  it("gives a social-only user the generic 401 on password login", async () => {
    await signIn({ sub: "social-1", email: "social1@example.com" });

    const response = await loginUser(app, {
      email: "social1@example.com",
      password: "SecurePassword123!",
    });

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("sends a social-only user no password reset code", async () => {
    const email = "reset1@example.com";
    const session = await signIn({ sub: "reset-1", email });

    await passwordResetService.trySendCode(email);

    await expect(
      prisma.emailCode.count({ where: { userId: session.body.data.user.id } }),
    ).resolves.toBe(0);
  });

  it("sets no password for a social-only user, even with a live code", async () => {
    const email = "reset2@example.com";
    const session = await signIn({ sub: "reset-2", email });
    const { id } = session.body.data.user;
    await emailCodeService.issueCode(id, "PASSWORD_RESET");

    const response = await confirmPasswordReset(app, {
      email,
      code: await findQueuedCode(email, "password-reset-code"),
      newPassword: "SecurePassword123!",
    });

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.code).toBe(API_ERROR_CODES.INVALID_EMAIL_CODE);
    await expect(
      prisma.user.findUniqueOrThrow({ where: { id } }),
    ).resolves.toMatchObject({ passwordHash: null });
  });

  it("still reports a new user after a sign-up that failed midway", async () => {
    const claims = { sub: "retry-1", email: "retry1@example.com" };
    vi.spyOn(refreshTokenService, "createRefreshToken").mockRejectedValueOnce(
      new Error("connection lost"),
    );

    const failed = await signIn(claims);
    const retried = await signIn(claims);

    expect(failed.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
    expect(retried.status).toBe(StatusCodes.OK);
    expect(retried.body.data.isNewUser).toBe(true);
  });

  it("returns 400 for an unknown provider", async () => {
    const response = await socialLogin(app, {
      provider: "FACEBOOK" as "GOOGLE",
      idToken: "token",
    });

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
  });

  it("deletes a social-only user with an emailed code", async () => {
    const email = "delete1@example.com";
    const session = await signIn({ sub: "delete-1", email });
    const { token, user } = session.body.data;

    const codeResponse = await postMyDeletionCode(app, token);
    expect(codeResponse.status).toBe(StatusCodes.ACCEPTED);

    const code = await findQueuedCode(email, "deletion-code");
    const response = await postMyDeletion(app, { code }, token);

    expect(response.status).toBe(StatusCodes.NO_CONTENT);
    await expect(
      prisma.user.count({ where: { uuid: user.uuid } }),
    ).resolves.toBe(0);
    await expect(
      prisma.userIdentity.count({ where: { providerUserId: "delete-1" } }),
    ).resolves.toBe(0);
  });
});
