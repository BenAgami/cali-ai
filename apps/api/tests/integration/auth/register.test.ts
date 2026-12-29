import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import {
  type RegisterUserDto,
  RegisterUserBuilder,
} from "../builders/registerUserBuilder";

import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import { registerUser } from "../helpers/requestSender/authRequests";

describe("POST /api/auth/register", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  it("should register a new user successfully", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder().build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.CREATED);
    expect(response.body.data).toHaveProperty("user");
    expect(response.body.data).toHaveProperty("token");
    expect(response.body.data).toHaveProperty("refreshToken");
    expect(typeof response.body.data.refreshToken).toBe("string");
    expect(response.body.data.user).toHaveProperty("id");
    expect(response.body.data.user.email).toBe(user.email);
    expect(response.body.data.user).not.toHaveProperty("password");
    expect(response.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("should return 400 for missing email", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder()
      .setEmail(undefined)
      .build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.email - Enter a valid email, like you@example.com.",
    );
  });

  it("should return 400 for invalid email format", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder()
      .setEmail("invalid-email")
      .build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.email - Enter a valid email, like you@example.com.",
    );
  });

  it("should return 400 for weak password", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder()
      .setPassword("123")
      .build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.password - Password must be at least 8 characters",
    );
  });

  it("should return 409 for duplicate email", async () => {
    const email = "duplicate@example.com";

    const user: RegisterUserDto = new RegisterUserBuilder()
      .setEmail(email)
      .build();

    await registerUser(app, user);

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.CONFLICT);
    expect(response.body.message).toBe("User with this email already exists");
  });

  it("returns the email taken error to the slower of two parallel signups", async () => {
    const user = new RegisterUserBuilder().build();

    const responses = await Promise.all([
      registerUser(app, user),
      registerUser(app, user),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([
      StatusCodes.CREATED,
      StatusCodes.CONFLICT,
    ]);
    const rejected = responses.find(
      ({ status }) => status === Number(StatusCodes.CONFLICT),
    );
    expect(rejected?.body.code).toBe(API_ERROR_CODES.EMAIL_TAKEN);
  });

  describe("an abandoned unverified account", () => {
    const email = "abandoned@example.com";
    const longAgo = new Date(Date.now() - 60 * 60 * 1000);

    const registerAbandoned = async () => {
      await registerUser(
        app,
        new RegisterUserBuilder().setEmail(email).build(),
      );
      const { id } = await prisma.user.findUniqueOrThrow({ where: { email } });
      await prisma.user.update({
        where: { id },
        data: { createdAt: longAgo },
      });
      await prisma.emailCode.updateMany({
        where: { userId: id },
        data: { createdAt: longAgo, expiresAt: longAgo },
      });
      return { id };
    };

    afterEach(async () => {
      await prisma.user.deleteMany({ where: { email } });
    });

    it("is replaced by a new signup once it has no live code", async () => {
      const abandoned = await registerAbandoned();

      const response = await registerUser(
        app,
        new RegisterUserBuilder().setEmail(email).build(),
      );

      expect(response.status).toBe(StatusCodes.CREATED);
      expect(response.body.data.user.id).not.toBe(abandoned.id);
      expect(
        await prisma.user.findUnique({ where: { id: abandoned.id } }),
      ).toBeNull();
    });

    it("is kept while it has a live code", async () => {
      const abandoned = await registerAbandoned();
      await prisma.emailCode.updateMany({
        where: { userId: abandoned.id },
        data: { expiresAt: new Date(Date.now() + 60 * 1000) },
      });

      const response = await registerUser(
        app,
        new RegisterUserBuilder().setEmail(email).build(),
      );

      expect(response.status).toBe(StatusCodes.CONFLICT);
    });

    it("is kept once verified", async () => {
      const abandoned = await registerAbandoned();
      await prisma.user.update({
        where: { id: abandoned.id },
        data: { emailVerifiedAt: new Date() },
      });

      const response = await registerUser(
        app,
        new RegisterUserBuilder().setEmail(email).build(),
      );

      expect(response.status).toBe(StatusCodes.CONFLICT);
    });
  });

  it("should return 400 for missing password", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder()
      .setPassword(undefined)
      .build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.password - Invalid input: expected string, received undefined",
    );
  });

  it("should return 400 for missing name", async () => {
    const user: RegisterUserDto = new RegisterUserBuilder()
      .setName(undefined)
      .build();

    const response = await registerUser(app, user);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.name - Invalid input: expected string, received undefined",
    );
  });
});
