import type { EmailContent } from "../types";
import { buildEmail } from "./buildEmail";

export const passwordChangedEmail = (): EmailContent =>
  buildEmail("Your password was changed", [
    "The password of your Cali AI account was just changed.",
    "If this wasn't you, reply to this email right away and we'll help you.",
  ]);

export const accountDeletedEmail = (): EmailContent =>
  buildEmail("Your account was deleted", [
    "Your Cali AI account was deleted, as requested.",
    "If this wasn't you, reply to this email.",
  ]);
