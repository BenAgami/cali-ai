import type { FormMessage } from "@src/types/form";

export const OTHER_PHONE_REMINDERS_NOTE =
  "Reminders on another phone? Turn them off there first.";

/** Must not say that nothing happened: the account may already be gone. */
export const DELETE_ACCOUNT_UNKNOWN_OUTCOME_MESSAGE: FormMessage = {
  text: "We couldn’t confirm that your account was deleted. Try again.",
  tone: "error",
};
export const DELETE_ACCOUNT_UNAVAILABLE_MESSAGE: FormMessage = {
  text: "We can’t delete your account right now. Your code still works, so try again in a few minutes.",
  tone: "error",
};
