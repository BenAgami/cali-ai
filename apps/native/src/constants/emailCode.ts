import { Platform, type TextInputProps } from "react-native";

/** Matches the API's own cooldown between two codes. */
export const RESEND_COOLDOWN_SECONDS = 60;

export const EMAIL_CODE_TEXT_INPUT_PROPS = {
  placeholder: "123456",
  keyboardType: "number-pad",
  textContentType: "oneTimeCode",
  /** On Android, `one-time-code` is only for codes sent by SMS. */
  autoComplete: Platform.OS === "android" ? "email-otp" : "one-time-code",
} as const satisfies TextInputProps;
