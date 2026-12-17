import { z } from "zod";

import { registry } from "../registry";

import {
  UpdateProfileBody,
  UpsertGoalBody,
  BodyMetricBody,
  AiConsentBody,
  DeleteAccountBody,
  SaveBodyMetricResponse,
  AiConsentResponse,
  UserProfileResponse,
  UpdateProfileResponse,
  GoalResponse,
  AvatarUploadUrlResponse,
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
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: UpdateProfileBody } },
    },
  },
  responses: {
    200: successResponse(UpdateProfileResponse, "Updated user profile"),
    400: errorResponse("Validation error"),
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
  summary: "Save height and weight for the current user",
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
  method: "post",
  path: "/users/me/deletion",
  tags: ["Users"],
  summary: "Permanently delete the current user's account and data",
  security: [bearerAuth],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: DeleteAccountBody } },
    },
  },
  responses: {
    204: { description: "Account deleted" },
    400: errorResponse("Validation error"),
    401: errorResponse("Unauthorized"),
    403: errorResponse("Incorrect password"),
    429: errorResponse("Too many attempts"),
    500: errorResponse("Internal server error"),
    503: errorResponse("Cleanup queue unavailable; nothing was deleted"),
  },
});

registry.registerPath({
  method: "get",
  path: "/users/{uuid}",
  tags: ["Users"],
  summary: "Get a user profile by UUID",
  security: [bearerAuth],
  request: {
    params: z.object({
      uuid: z.uuid().openapi({ description: "User UUID (v7)" }),
    }),
  },
  responses: {
    200: successResponse(UserProfileResponse, "User profile"),
    400: errorResponse("Invalid UUID"),
    401: errorResponse("Unauthorized"),
    404: errorResponse("User not found"),
    500: errorResponse("Internal server error"),
  },
});
