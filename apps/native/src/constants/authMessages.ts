import type { FormMessage } from "@src/types/form";

export const CONNECTION_FAILED_MESSAGE: FormMessage = {
  text: "Something went wrong. Check your connection and try again.",
  tone: "info",
};
export const TOO_MANY_SIGN_INS_MESSAGE: FormMessage = {
  text: "Too many attempts. Wait a few minutes, then try again.",
  tone: "error",
};
export const WRONG_LOGIN_DETAILS_MESSAGE: FormMessage = {
  text: "That email and password don’t match. Check them, or reset your password.",
  tone: "error",
};

export const EMAIL_TAKEN_FIELD_ERROR =
  "An account with this email already exists. Log in instead.";
export const PASSWORD_RULES_FIELD_ERROR =
  "Your password still needs the unticked rules below.";

export const SOCIAL_ACCOUNT_EXISTS_MESSAGE: FormMessage = {
  text: "An account with this email already exists. Log in with your email and password.",
  tone: "error",
};
export const SOCIAL_EMAIL_REQUIRED_MESSAGE: FormMessage = {
  text: "Google didn’t share a verified email address. Choose another Google account, or create an account with your email.",
  tone: "error",
};
export const NO_GOOGLE_ACCOUNT_MESSAGE: FormMessage = {
  text: "There’s no Google account on this phone. Add one in the phone’s settings, or use your email.",
  tone: "error",
};
export const GOOGLE_UNAVAILABLE_MESSAGE: FormMessage = {
  text: "Google sign-in isn’t working right now. Try again in a few minutes, or use your email.",
  tone: "error",
};
export const APPLE_NOT_CONNECTED_MESSAGE: FormMessage = {
  text: "Apple sign-in isn’t connected yet. Only development builds show this button.",
  tone: "info",
};
