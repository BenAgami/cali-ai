import { EMAIL_CODE_LENGTH } from "@repo/common";

/**
 * Keeps only the digits of a typed or pasted code. It replaces `maxLength`,
 * which would cut a code pasted with a space in front.
 */
export const toEmailCodeInput = (text: string): string =>
  text.replace(/\D/g, "").slice(0, EMAIL_CODE_LENGTH);
