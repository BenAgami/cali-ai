import { z } from "zod";

import { aiConsentStatusSchema } from "./aiConsent";
import { confirmEmailSchema, emailVerificationStatusSchema } from "./auth";
import { birthDateSchema } from "./birthDate";
import { bodyMetricSchema } from "./bodyMetric";

export const EXPERIENCE_LEVELS = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const GOAL_TYPES = [
  "SKILL",
  "STRENGTH",
  "ENDURANCE",
  "MOBILITY",
  "CONSISTENCY",
] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const SEXES = ["MALE", "FEMALE"] as const;
export type Sex = (typeof SEXES)[number];

export const updateProfileSchema = z
  .object({
    username: z.string().trim().min(3).max(30).optional(),
    avatarUrl: z.url().optional(),
    experienceLevel: z.enum(EXPERIENCE_LEVELS).optional(),
    birthDate: birthDateSchema.optional(),
    /** Null removes the answer. */
    sex: z.enum(SEXES).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field required",
  });
export type UpdateProfileValues = z.infer<typeof updateProfileSchema>;

export const upsertGoalSchema = z.object({
  goalType: z.enum(GOAL_TYPES),
  title: z.string().trim().min(1).max(100),
  targetValue: z.number().positive().optional(),
  targetUnit: z.string().trim().max(30).optional(),
});
export type UpsertGoalValues = z.infer<typeof upsertGoalSchema>;

export const deleteAccountSchema = confirmEmailSchema.pick({ code: true });
export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;

export const deleteUnderageAccountSchema = z.object({
  birthDate: birthDateSchema,
});
export type DeleteUnderageAccountValues = z.infer<
  typeof deleteUnderageAccountSchema
>;

export const goalSchema = z.object({
  goalType: z.enum(GOAL_TYPES),
  title: z.string(),
  targetValue: z.number().nullable(),
  targetUnit: z.string().nullable(),
});
export type Goal = z.infer<typeof goalSchema>;

export const userProfileSchema = emailVerificationStatusSchema.extend({
  uuid: z.uuid(),
  username: z.string(),
  email: z.email(),
  fullName: z.string(),
  avatarUrl: z.url().nullable(),
  /** False for an account that only signs in with a provider. */
  hasPassword: z.boolean(),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).nullable(),
  birthDate: z.iso.date().nullable(),
  /** With a birth date saved, null means the person skipped the question. */
  sex: z.enum(SEXES).nullable(),
  goals: z.array(goalSchema),
  bodyMetric: bodyMetricSchema.nullable(),
  ...aiConsentStatusSchema.shape,
});
export type UserProfile = z.infer<typeof userProfileSchema>;
