import type { EmailContent } from "../types";
import { buildEmail } from "./buildEmail";

export type CodeEmailVariables = { code: string; expiresInMinutes: number };

const describeExpiry = (expiresInMinutes: number): string =>
  `The code is valid for ${expiresInMinutes} minutes.`;

export const verificationCodeEmail = ({
  code,
  expiresInMinutes,
}: CodeEmailVariables): EmailContent =>
  buildEmail("Verify your email", [
    "Enter this code in the Cali AI app to verify your email:",
    { code },
    describeExpiry(expiresInMinutes),
    "If you didn't ask for this code, you can ignore this email.",
  ]);

export const passwordResetCodeEmail = ({
  code,
  expiresInMinutes,
}: CodeEmailVariables): EmailContent =>
  buildEmail("Reset your password", [
    "Enter this code in the Cali AI app to choose a new password:",
    { code },
    describeExpiry(expiresInMinutes),
    "If you didn't ask for this code, you can ignore this email. Your password stays the same.",
  ]);

export const deletionCodeEmail = ({
  code,
  expiresInMinutes,
}: CodeEmailVariables): EmailContent =>
  buildEmail("Confirm your account deletion", [
    "Enter this code in the Cali AI app to delete your account and all its data:",
    { code },
    describeExpiry(expiresInMinutes),
    "If you didn't ask for this code, you can ignore this email. Your account stays as it is.",
  ]);
