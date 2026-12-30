import { z, type ZodEmail, type ZodString } from "zod";

import { EMAIL_CODE_LENGTH } from "../constants/emailCode";
import { AUTH_MESSAGES } from "../constants/messages";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERNS,
} from "../constants/passwordRules";

/**
 * Letters of any alphabet with their accents. Between them: spaces, hyphens,
 * apostrophes, the Hebrew maqaf (05BE) and geresh (05F3), and the invisible
 * joiners (200C, 200D) that some Persian and Indian names need.
 */
const FULL_NAME_PATTERN =
  /^\p{L}[\u200D\u200C\p{L}\p{M}\s'\u2018\u2019\u02BC\u05F3\u05BE-]*$/u;

const fullNameSchema: ZodString = z
  .string()
  .trim()
  .min(1, AUTH_MESSAGES.nameRequired)
  .regex(FULL_NAME_PATTERN, AUTH_MESSAGES.nameInvalid);

/** The longest address that email servers accept. */
const EMAIL_MAX_LENGTH = 254;

const emailSchema: ZodEmail = z
  .email(AUTH_MESSAGES.emailInvalid)
  .max(EMAIL_MAX_LENGTH, AUTH_MESSAGES.emailInvalid);

/** bcrypt ignores everything after this many bytes. */
const PASSWORD_MAX_BYTES = 72;

const newPasswordSchema: ZodString = z
  .string()
  .min(PASSWORD_MIN_LENGTH, AUTH_MESSAGES.passwordTooShort(PASSWORD_MIN_LENGTH))
  .regex(PASSWORD_PATTERNS.uppercase, AUTH_MESSAGES.passwordUppercase)
  .regex(PASSWORD_PATTERNS.lowercase, AUTH_MESSAGES.passwordLowercase)
  .regex(PASSWORD_PATTERNS.number, AUTH_MESSAGES.passwordNumber)
  .regex(PASSWORD_PATTERNS.symbol, AUTH_MESSAGES.passwordSpecialChar)
  .refine(
    (val) => new TextEncoder().encode(val).length <= PASSWORD_MAX_BYTES,
    AUTH_MESSAGES.passwordTooLong(PASSWORD_MAX_BYTES),
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, AUTH_MESSAGES.passwordRequired),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: fullNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterValues = z.infer<typeof registerSchema>;

/** Add a provider by adding its own object to this union. */
export const socialLoginSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("GOOGLE"),
    idToken: z.string().min(1).max(8192),
  }),
]);
export type SocialLoginValues = z.infer<typeof socialLoginSchema>;
export type SocialProvider = SocialLoginValues["provider"];

const refreshTokenField = z
  .string()
  .length(64)
  .regex(/^[0-9a-f]+$/, "Invalid token format");

export const refreshTokenSchema = z.object({
  refreshToken: refreshTokenField,
});
export type RefreshTokenValues = z.infer<typeof refreshTokenSchema>;

export const logoutSchema = z.object({
  refreshToken: refreshTokenField,
});
export type LogoutValues = z.infer<typeof logoutSchema>;

export const confirmEmailSchema = z.object({
  code: z
    .string()
    .length(EMAIL_CODE_LENGTH, AUTH_MESSAGES.emailCodeInvalid)
    .regex(/^[0-9]+$/, AUTH_MESSAGES.emailCodeInvalid),
});
export type ConfirmEmailValues = z.infer<typeof confirmEmailSchema>;

export const changeEmailSchema = z.object({ email: emailSchema });
export type ChangeEmailValues = z.infer<typeof changeEmailSchema>;

export const requestPasswordResetSchema = z.object({ email: emailSchema });
export type RequestPasswordResetValues = z.infer<
  typeof requestPasswordResetSchema
>;

export const confirmPasswordResetSchema = confirmEmailSchema.extend({
  email: emailSchema,
  newPassword: newPasswordSchema,
});
export type ConfirmPasswordResetValues = z.infer<
  typeof confirmPasswordResetSchema
>;

export const changeEmailResponseSchema = z.object({
  email: z.email(),
  isCodeSent: z.boolean(),
});
export type ChangeEmailResponse = z.infer<typeof changeEmailResponseSchema>;

/** Part of every user object the API returns to its owner. */
export const emailVerificationStatusSchema = z.object({
  isEmailVerified: z.boolean(),
});

export const authTokensSchema = z.object({
  token: z.string(),
  refreshToken: z.string(),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

export const authSessionSchema = authTokensSchema.extend({
  user: emailVerificationStatusSchema.extend({ uuid: z.uuid() }),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const socialLoginSessionSchema = authSessionSchema.extend({
  isNewUser: z.boolean(),
});
export type SocialLoginSession = z.infer<typeof socialLoginSessionSchema>;

export const authNonceSchema = z.object({ nonce: z.string() });
export type AuthNonce = z.infer<typeof authNonceSchema>;
