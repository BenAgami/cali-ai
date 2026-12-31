import { registry } from "../registry";

import {
  UpdateProfileBody,
  UpsertGoalBody,
  BodyMetricBody,
  AiConsentBody,
  DeleteAccountBody,
  DeleteUnderageAccountBody,
  SaveBodyMetricResponse,
  AiConsentResponse,
  UserProfileResponse,
  UpdateProfileResponse,
  GoalResponse,
  AvatarUploadUrlResponse,
  messageResponse,
  successResponse,
  errorResponse,
} from "../schemas";

const bearerAuth = { BearerAuth: [] };

registry.registerPath({
  method: "get",
  path: "/users/me",
  tags: ["Users"],
  summary: "Get current user profile",
  security: [bearerAuth],
  responses: {
    200: successResponse(UserProfileResponse, "Current user profile"),
    401: errorResponse("Unauthorized"),
    404: errorResponse("User not found"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "patch",
  path: "/users/me",
  tags: ["Users"],
  summary: "Update current user profile",
  description: "Send `sex: null` to remove a saved answer.",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: UpdateProfileBody } },
    },
  },
  responses: {
    200: successResponse(UpdateProfileResponse, "Updated user profile"),
    400: errorResponse(
      "Validation error, or a birth date below the minimum age (BELOW_MINIMUM_AGE); nothing was saved",
    ),
    401: errorResponse("Unauthorized"),
    404: errorResponse("User not found"),
    409: errorResponse("Username already taken"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/avatar-upload-url",
  tags: ["Users"],
  summary: "Get presigned S3 URL for avatar upload",
  security: [bearerAuth],
  responses: {
    200: successResponse(AvatarUploadUrlResponse, "Presigned upload URL"),
    401: errorResponse("Unauthorized"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/goals",
  tags: ["Users"],
  summary: "Create a goal for the current user",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: UpsertGoalBody } },
    },
  },
  responses: {
    201: successResponse(GoalResponse, "Goal created"),
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    404: errorResponse("User not found"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/body-metrics",
  tags: ["Users"],
  summary: "Save height, weight or both for the current user",
  description:
    "A missing value is copied from the latest record, or stays null when there is none.",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: BodyMetricBody } },
    },
  },
  responses: {
    201: successResponse(SaveBodyMetricResponse, "Body metrics saved"),
    200: successResponse(
      SaveBodyMetricResponse,
      "Body metrics unchanged, no new row created",
    ),
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/ai-consent",
  tags: ["Users"],
  summary: "Record acceptance of the AI privacy notice",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: AiConsentBody } },
    },
  },
  responses: {
    200: successResponse(AiConsentResponse, "AI consent recorded"),
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "delete",
  path: "/users/me/ai-consent",
  tags: ["Users"],
  summary: "Withdraw AI consent",
  description:
    "Safe to repeat. Generating a workout then fails with AI_CONSENT_REQUIRED until a new consent. Existing workout plans stay.",
  security: [bearerAuth],
  responses: {
    200: successResponse(AiConsentResponse, "AI consent withdrawn"),
    401: errorResponse("Unauthorized"),
    500: errorResponse("Internal server error"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/deletion/code",
  tags: ["Users"],
  summary: "Send a code that confirms deleting the account",
  description: "Also open to users who haven't verified their email.",
  security: [bearerAuth],
  responses: {
    202: messageResponse("Account deletion code sent"),
    401: errorResponse("Unauthorized"),
    429: errorResponse("Cooldown running or daily code limit reached"),
    500: errorResponse("Internal server error"),
    503: errorResponse("The code couldn't be sent"),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/deletion",
  tags: ["Users"],
  summary: "Permanently delete the current user's account and data with a code",
  description: "Also open to users who haven't verified their email.",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: DeleteAccountBody } },
    },
  },
  responses: {
    204: { description: "Account deleted" },
    400: errorResponse("Validation error, or a wrong, expired or used code"),
    401: errorResponse("Unauthorized"),
    429: errorResponse("Too many attempts"),
    500: errorResponse("Internal server error"),
    503: errorResponse(
      "Cleanup queue unavailable; nothing was deleted and the code still works",
    ),
  },
});

registry.registerPath({
  method: "post",
  path: "/users/me/deletion/underage",
  tags: ["Users"],
  summary: "Permanently delete a new account of a person below the minimum age",
  description:
    "Needs no code, but works only for an account less than 24 hours old that never saved a birth date. The date isn't stored.",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: DeleteUnderageAccountBody } },
    },
  },
  responses: {
    204: { description: "Account deleted" },
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    403: errorResponse(
      "Nothing was deleted: delete the account with a code instead (ACCOUNT_DELETION_CODE_REQUIRED), or the email isn't verified (EMAIL_NOT_VERIFIED)",
    ),
    429: errorResponse("Too many attempts"),
    500: errorResponse("Internal server error"),
    503: errorResponse("Cleanup queue unavailable; nothing was deleted"),
  },
});
