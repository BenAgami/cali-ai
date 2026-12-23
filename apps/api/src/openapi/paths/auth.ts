import { registry } from "../registry";

import {
  LoginBody,
  RegisterBody,
  RefreshTokenBody,
  LogoutBody,
  ConfirmEmailBody,
  ChangeEmailBody,
  RegisterResponse,
  LoginResponse,
  RefreshTokenResponse,
  ChangeEmailResponse,
  successResponse,
  messageResponse,
  errorResponse,
} from "../schemas";

const bearerAuth = { BearerAuth: [] };

registry.registerPath({
  method: "post",
  path: "/auth/register",
  tags: ["Auth"],
  summary: "Register a new user",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: RegisterBody } },
    },
  },
  responses: {
    201: successResponse(RegisterResponse, "User registered"),
    400: errorResponse("Validation error"),
    409: errorResponse("Email or username already in use"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/login",
  tags: ["Auth"],
  summary: "Authenticate a user - Login",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: LoginBody } },
    },
  },
  responses: {
    200: successResponse(LoginResponse, "Login successful"),
    400: errorResponse("Validation error"),
    401: errorResponse("Invalid credentials"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/refresh",
  tags: ["Auth"],
  summary: "Refresh access token",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: RefreshTokenBody } },
    },
  },
  responses: {
    200: successResponse(RefreshTokenResponse, "Tokens refreshed"),
    400: errorResponse("Validation error"),
    401: errorResponse("Invalid or expired refresh token"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/logout",
  tags: ["Auth"],
  summary: "Logout and revoke refresh token",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: LogoutBody } },
    },
  },
  responses: {
    200: messageResponse("Logged out successfully"),
    400: errorResponse("Validation error"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification",
  tags: ["Auth"],
  summary: "Send a verification code to the current email",
  security: [bearerAuth],
  responses: {
    202: messageResponse("Verification code sent"),
    401: errorResponse("Unauthorized"),
    409: errorResponse("Email already verified"),
    429: errorResponse("Cooldown running or daily code limit reached"),
    503: errorResponse("The code couldn't be sent"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification/confirm",
  tags: ["Auth"],
  summary: "Verify the email with a code and get a new token pair",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: ConfirmEmailBody } },
    },
  },
  responses: {
    200: successResponse(LoginResponse, "Email verified"),
    400: errorResponse("Validation error, or a wrong, expired or used code"),
    401: errorResponse("Unauthorized"),
    409: errorResponse("Email already verified"),
    429: errorResponse("Too many attempts"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "patch",
  path: "/auth/email-verification/email",
  tags: ["Auth"],
  summary: "Change the email before it is verified, and send a code to it",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: ChangeEmailBody } },
    },
  },
  responses: {
    200: successResponse(ChangeEmailResponse, "Email changed"),
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    409: errorResponse("Email taken, or already verified"),
    429: errorResponse("Too many requests"),
    500: errorResponse("Internal server error"),
  },
});
