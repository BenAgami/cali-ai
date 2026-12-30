import type { FormMessage } from "@src/types/form";

export const INVALID_CODE_MESSAGE =
  "This code is wrong or has expired. Check it, or ask for a new one.";
export const CODE_COOLDOWN_MESSAGE =
  "We sent a code a moment ago. Check your inbox, or wait before asking again.";
export const CODE_DAILY_LIMIT_MESSAGE =
  "You’ve asked for too many codes today. Try again tomorrow.";
export const PASSWORD_UNCHANGED_MESSAGE =
  "This is already your password. Choose a different one.";
export const EMAIL_TAKEN_MESSAGE = "An account with this email already exists.";
export const CODE_UNAVAILABLE_MESSAGE =
  "We can’t send codes right now. Please try again in a few minutes.";

export const PASSWORD_MAYBE_CHANGED_MESSAGE: FormMessage = {
  text: "Your password may already be changed. Try logging in with the new one.",
  tone: "info",
};
export const CODE_NOT_SENT_MESSAGE: FormMessage = {
  text: "Your email was changed, but we couldn’t send the code. Ask for a new one.",
  tone: "error",
};
