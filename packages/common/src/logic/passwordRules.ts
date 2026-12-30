import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERNS,
} from "../constants/passwordRules";

/** The rules a user can tick off while typing a new password. */
export const PASSWORD_RULES = [
  "length",
  "uppercase",
  "lowercase",
  "number",
  "symbol",
] as const;
export type PasswordRule = (typeof PASSWORD_RULES)[number];

export const isPasswordRuleMet = (
  rule: PasswordRule,
  password: string,
): boolean =>
  rule === "length"
    ? password.length >= PASSWORD_MIN_LENGTH
    : PASSWORD_PATTERNS[rule].test(password);
