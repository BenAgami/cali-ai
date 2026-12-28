import { registry } from "../registry";

import {
  LoginBody,
  RegisterBody,
  RefreshTokenBody,
  LogoutBody,
  ConfirmEmailBody,
  ChangeEmailBody,
  RequestPasswordResetBody,
  ConfirmPasswordResetBody,
  SocialLoginBody,
  RegisterResponse,
  LoginResponse,
  RefreshTokenResponse,
  ChangeEmailResponse,
  SocialLoginResponse,
  AuthNonceResponse,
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
  path: "/auth/nonce",
  tags: ["Auth"],
  summary: "Create a single-use nonce for a provider sign-in",
  responses: {
    201: successResponse(AuthNonceResponse, "Nonce created"),
    429: errorResponse("Too many requests"),
    503: errorResponse("Social sign-in unavailable"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/social",
  tags: ["Auth"],
  summary: "Sign in with a provider's ID token, registering new users",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: SocialLoginBody } },
    },
  },
  responses: {
    200: successResponse(SocialLoginResponse, "Signed in"),
    400: errorResponse(
      "Validation error, or the provider shared no verified email",
    ),
    401: errorResponse("Invalid, expired or already used ID token"),
    409: errorResponse("The email belongs to an existing account"),
    429: errorResponse("Too many requests"),
    500: errorResponse("Internal server error"),
    503: errorResponse("Social sign-in unavailable"),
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

registry.registerPath({
  method: "post",
  path: "/auth/password-reset",
  tags: ["Auth"],
  summary:
    "Send a password reset code, if the account exists and has a password",
  description:
    "Always returns the same 202 for a valid email, whether or not an account exists. It doesn't confirm that a code was sent: an unknown email, a running cooldown, a reached daily limit and a failed send all look the same. A repeat within the cooldown isn't counted towards the request limits.",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: RequestPasswordResetBody } },
    },
  },
  responses: {
    202: messageResponse("Request accepted, whether or not the account exists"),
    400: errorResponse("Validation error"),
    429: errorResponse(
      "Too many requests from this IP, in total or for this email",
    ),
    500: errorResponse("Internal server error"),
    503: errorResponse("Emails can't be sent right now, whatever the address"),
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/password-reset/confirm",
  tags: ["Auth"],
  summary: "Set a new password with a code and get a new token pair",
  description:
    "Signs the user out of every other session and verifies their email. The current password is refused with `PASSWORD_UNCHANGED`, and the code can then be used again.",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: ConfirmPasswordResetBody } },
    },
  },
  responses: {
    200: successResponse(LoginResponse, "Password reset"),
    400: errorResponse(
      "Validation error, an unknown email, a wrong, expired or used code, or the current password",
    ),
    401: errorResponse("Another reset ended this session before it started"),
    429: errorResponse(
      "Too many attempts from this IP, or too many wrong codes for this email",
    ),
    500: errorResponse("Internal server error"),
  },
});
