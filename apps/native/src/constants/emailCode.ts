import type { AuthInputProps } from "@repo/ui";

/** Matches the API's own cooldown between two codes. */
export const RESEND_COOLDOWN_SECONDS = 60;

export const EMAIL_CODE_INPUT_PROPS = {
  label: "Code",
  icon: "lock",
  placeholder: "123456",
  keyboardType: "number-pad",
  textContentType: "oneTimeCode",
  autoComplete: "one-time-code",
} as const satisfies AuthInputProps;
