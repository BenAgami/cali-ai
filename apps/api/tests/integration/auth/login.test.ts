import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import type { getPrismaClient } from "@repo/db";

import {
  type RegisterUserDto,
  RegisterUserBuilder,
} from "../builders/registerUserBuilder";

import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";
import {
  LoginUserBuilder,
  type LoginUserDto,
} from "../builders/loginUserBuilder";
import { registerUser, loginUser } from "../helpers/requestSender/authRequests";
import {
  expectOnlySessionFields,
  PERSONAL_DETAILS,
} from "../helpers/sessionUser";

describe("POST /api/auth/login", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  it("should login successfully with valid credentials", async () => {
    const registerUserDto: RegisterUserDto = new RegisterUserBuilder().build();

    await registerUser(app, registerUserDto);
    await prisma.user.update({
      where: { email: registerUserDto.email },
      data: PERSONAL_DETAILS,
    });

    const loginUserDto: LoginUserDto = new LoginUserBuilder()
      .fromRegisterDto(registerUserDto)
      .build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.body.data).toHaveProperty("user");
    expect(response.body.data).toHaveProperty("token");
    expect(response.body.data).toHaveProperty("refreshToken");
    expect(typeof response.body.data.refreshToken).toBe("string");
    expectOnlySessionFields(response.body.data.user);
  });

  it("should return 401 for wrong password", async () => {
    const registerUserDto: RegisterUserDto = new RegisterUserBuilder().build();

    await registerUser(app, registerUserDto);

    const loginUserDto = new LoginUserBuilder()
      .fromRegisterDto(registerUserDto)
      .setPassword("WrongPassword123!")
      .build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("should return 401 if user does not exist", async () => {
    const loginUserDto: LoginUserDto = new LoginUserBuilder().build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("should return 400 for invalid email format", async () => {
    const loginUserDto: LoginUserDto = new LoginUserBuilder()
      .setEmail("invalid-email")
      .build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.email - Enter a valid email, like you@example.com.",
    );
  });

  it("should return 400 when email is missing", async () => {
    const loginUserDto: LoginUserDto = new LoginUserBuilder()
      .setEmail(undefined)
      .build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.email - Enter a valid email, like you@example.com.",
    );
  });

  it("should return 400 when password is missing", async () => {
    const loginUserDto: LoginUserDto = new LoginUserBuilder()
      .setPassword(undefined)
      .build();

    const response = await loginUser(app, loginUserDto);

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.details[0].message).toBe(
      "body.password - Invalid input: expected string, received undefined",
    );
  });
});
