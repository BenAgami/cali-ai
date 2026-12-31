import { registry } from "./registry";

import { z } from "zod";

import {
  loginSchema,
  registerSchema,
  requestPasswordResetSchema,
  authSessionSchema,
  changeEmailResponseSchema,
  changeEmailSchema,
  confirmEmailSchema,
  confirmPasswordResetSchema,
  emailVerificationStatusSchema,
  refreshTokenSchema,
  logoutSchema,
  socialLoginSchema,
  socialLoginSessionSchema,
  authNonceSchema,
  updateProfileSchema,
  upsertGoalSchema,
  createWorkoutPlanSchema,
  updateWorkoutPlanSchema,
  createRecordedSetSchema,
  EXPERIENCE_LEVELS,
  GOAL_TYPES,
  SEXES,
  exerciseDetailSchema,
  workoutPlanWithExercisesSchema,
  workoutRunResponseSchema,
  pageMetaSchema,
  poseCapturePayloadSchema,
  captureAcceptedResponseSchema,
  analysisStatusEventSchema,
  formAnalysisResponseSchema,
  recordedSetSummarySchema,
  recordedSetResponseSchema,
  recordedSetListItemSchema,
  bodyMetricInputSchema,
  aiConsentSchema,
  aiConsentStatusSchema,
  deleteAccountSchema,
  deleteUnderageAccountSchema,
  saveBodyMetricResponseSchema,
  generateWorkoutPlanSchema,
  workoutGenerationPreviewSchema,
} from "@repo/common";

import { Role, GoalStatus } from "@repo/db";

// ── Primitive helpers ─────────────────────────────────────────────────────────

const enumValues = <T extends Record<string, string>>(e: T) =>
  Object.values(e) as [string, ...string[]];

const isoDateTime = () =>
  z
    .string()
    .openapi({ format: "date-time", example: "2026-06-27T12:34:56.000Z" });

const decimalString = () =>
  z.string().openapi({
    description: "Decimal value serialized as a string",
    example: "12.50",
  });

const birthDateField = () =>
  z.iso.date().nullable().openapi({ example: "1998-04-23" });

const sexField = () =>
  z.enum(SEXES).nullable().openapi({
    description:
      "With a birth date saved, null means the person skipped the question.",
  });

const RoleEnum = z.enum(enumValues(Role));
const ExperienceLevelEnum = z.enum(EXPERIENCE_LEVELS);
const GoalTypeEnum = z.enum(GOAL_TYPES);
const GoalStatusEnum = z.enum(enumValues(GoalStatus));

// ── Request bodies (reuse the shared @repo/common schemas) ────────────────────

export const LoginBody = registry.register("LoginBody", loginSchema);
export const RegisterBody = registry.register("RegisterBody", registerSchema);
export const RefreshTokenBody = registry.register(
  "RefreshTokenBody",
  refreshTokenSchema,
);
export const LogoutBody = registry.register("LogoutBody", logoutSchema);
export const ConfirmEmailBody = registry.register(
  "ConfirmEmailBody",
  confirmEmailSchema,
);
export const ChangeEmailBody = registry.register(
  "ChangeEmailBody",
  changeEmailSchema,
);
export const RequestPasswordResetBody = registry.register(
  "RequestPasswordResetBody",
  requestPasswordResetSchema,
);
export const ConfirmPasswordResetBody = registry.register(
  "ConfirmPasswordResetBody",
  confirmPasswordResetSchema,
);
export const SocialLoginBody = registry.register(
  "SocialLoginBody",
  socialLoginSchema,
);
export const UpdateProfileBody = registry.register(
  "UpdateProfileBody",
  updateProfileSchema,
);
export const UpsertGoalBody = registry.register(
  "UpsertGoalBody",
  upsertGoalSchema,
);
export const BodyMetricBody = registry.register(
  "BodyMetricBody",
  bodyMetricInputSchema,
);
export const DeleteAccountBody = registry.register(
  "DeleteAccountBody",
  deleteAccountSchema,
);
export const DeleteUnderageAccountBody = registry.register(
  "DeleteUnderageAccountBody",
  deleteUnderageAccountSchema,
);
export const AiConsentBody = registry.register(
  "AiConsentBody",
  aiConsentSchema,
);
export const CreateWorkoutPlanBody = registry.register(
  "CreateWorkoutPlanBody",
  createWorkoutPlanSchema,
);
export const UpdateWorkoutPlanBody = registry.register(
  "UpdateWorkoutPlanBody",
  updateWorkoutPlanSchema,
);
export const GenerateWorkoutPlanBody = registry.register(
  "GenerateWorkoutPlanBody",
  generateWorkoutPlanSchema,
);
export const CreateRecordedSetBody = registry.register(
  "CreateRecordedSetBody",
  createRecordedSetSchema,
);
registry.register("PoseCaptureBody", poseCapturePayloadSchema);

// ── Response envelope ─────────────────────────────────────────────────────────

const ErrorResponse = registry.register(
  "ErrorResponse",
  z.object({
    success: z.literal(false),
    message: z.string(),
    code: z.string(),
  }),
);

export const errorResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: ErrorResponse } },
});

export const successResponse = (
  dataSchema: z.ZodTypeAny,
  description: string,
) => ({
  description,
  content: {
    "application/json": {
      schema: z.object({
        success: z.literal(true),
        message: z.string(),
        data: dataSchema,
      }),
    },
  },
});

export const messageResponse = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: z.object({
        success: z.literal(true),
        message: z.string(),
      }),
    },
  },
});

const PageMeta = registry.register("PageMeta", pageMetaSchema);

export const paginatedData = (itemSchema: z.ZodTypeAny) =>
  z.object({
    items: z.array(itemSchema),
    page: PageMeta,
  });

// ── Auth responses ────────────────────────────────────────────────────────────

const RegisterUser = emailVerificationStatusSchema.extend({
  id: z.number().int(),
  uuid: z.uuid(),
  email: z.email(),
  fullName: z.string(),
  username: z.string(),
  createdAt: isoDateTime(),
  role: RoleEnum,
});

const LoginUser = emailVerificationStatusSchema.extend({
  id: z.number().int(),
  uuid: z.uuid(),
  email: z.email(),
  username: z.string(),
  fullName: z.string(),
  role: RoleEnum,
  avatarUrl: z.string().nullable(),
  experienceLevel: ExperienceLevelEnum.nullable(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const RegisterResponse = registry.register(
  "RegisterResponse",
  authSessionSchema.extend({ user: RegisterUser }),
);

export const LoginResponse = registry.register(
  "LoginResponse",
  authSessionSchema.extend({ user: LoginUser }),
);

export const SocialLoginResponse = registry.register(
  "SocialLoginResponse",
  socialLoginSessionSchema.extend({ user: RegisterUser }),
);

export const AuthNonceResponse = registry.register(
  "AuthNonceResponse",
  authNonceSchema,
);

export const RefreshTokenResponse = registry.register(
  "RefreshTokenResponse",
  authSessionSchema,
);

export const ChangeEmailResponse = registry.register(
  "ChangeEmailResponse",
  changeEmailResponseSchema,
);

// ── User responses ────────────────────────────────────────────────────────────

const GoalSummary = z.object({
  id: z.number().int(),
  goalType: GoalTypeEnum,
  title: z.string(),
  targetValue: decimalString().nullable(),
  targetUnit: z.string().nullable(),
});

export const UserProfileResponse = registry.register(
  "UserProfileResponse",
  emailVerificationStatusSchema.extend({
    id: z.number().int(),
    uuid: z.uuid(),
    email: z.email(),
    fullName: z.string(),
    username: z.string(),
    avatarUrl: z.string().nullable(),
    hasPassword: z.boolean().openapi({
      description:
        "False for an account that only signs in with a provider, such as Google.",
    }),
    experienceLevel: ExperienceLevelEnum.nullable(),
    birthDate: birthDateField(),
    sex: sexField(),
    createdAt: isoDateTime(),
    updatedAt: isoDateTime(),
    role: RoleEnum,
    goals: z.array(GoalSummary),
    bodyMetric: z
      .object({
        heightCm: z.number(),
        weightKg: z.number(),
        createdAt: isoDateTime(),
      })
      .nullable(),
    aiConsentVersion: z.string().nullable(),
    aiConsentAt: isoDateTime().nullable(),
  }),
);

export const SaveBodyMetricResponse = registry.register(
  "SaveBodyMetricResponse",
  saveBodyMetricResponseSchema,
);

export const AiConsentResponse = registry.register(
  "AiConsentResponse",
  aiConsentStatusSchema.extend({ aiConsentAt: isoDateTime().nullable() }),
);

export const UpdateProfileResponse = registry.register(
  "UpdateProfileResponse",
  z.object({
    uuid: z.uuid(),
    username: z.string(),
    email: z.email(),
    fullName: z.string(),
    avatarUrl: z.string().nullable(),
    experienceLevel: ExperienceLevelEnum.nullable(),
    birthDate: birthDateField(),
    sex: sexField(),
    createdAt: isoDateTime(),
    updatedAt: isoDateTime(),
    role: RoleEnum,
  }),
);

export const AvatarUploadUrlResponse = registry.register(
  "AvatarUploadUrlResponse",
  z.object({
    uploadUrl: z.string(),
    key: z.string(),
    publicUrl: z.string(),
  }),
);

export const GoalResponse = registry.register(
  "GoalResponse",
  z.object({
    id: z.number().int(),
    goalType: GoalTypeEnum,
    title: z.string(),
    targetValue: decimalString().nullable(),
    targetUnit: z.string().nullable(),
    status: GoalStatusEnum,
    createdAt: isoDateTime(),
  }),
);

// ── Exercise responses ────────────────────────────────────────────────────────
// Reuses the response shapes shared with apps/native via @repo/common so the
// two clients of this API can't drift apart.

export const ExerciseResponse = registry.register(
  "Exercise",
  exerciseDetailSchema,
);

// ── Workout responses ─────────────────────────────────────────────────────────

export const WorkoutPlanResponse = registry.register(
  "WorkoutPlan",
  workoutPlanWithExercisesSchema,
);

export const WorkoutGenerationPreviewResponse = registry.register(
  "WorkoutGenerationPreview",
  workoutGenerationPreviewSchema,
);

export const WorkoutRunResponse = registry.register(
  "WorkoutRun",
  workoutRunResponseSchema,
);

// ── Recorded set responses ─────────────────────────────────────────────────

export const RecordedSetResponse = registry.register(
  "RecordedSet",
  recordedSetResponseSchema,
);

export const RecordedSetListItem = registry.register(
  "RecordedSetListItem",
  recordedSetListItemSchema,
);

export const CaptureAccepted = registry.register(
  "CaptureAccepted",
  captureAcceptedResponseSchema,
);

registry.register("AnalysisStatusEvent", analysisStatusEventSchema);

export const FormAnalysisResponse = registry.register(
  "FormAnalysisResponse",
  formAnalysisResponseSchema,
);

export const RecordedSetSummary = registry.register(
  "RecordedSetSummary",
  recordedSetSummarySchema,
);
