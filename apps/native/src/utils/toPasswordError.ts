import { isPasswordRuleMet, PASSWORD_RULES } from "@repo/common";

import { PASSWORD_RULES_FIELD_ERROR } from "@src/constants/authMessages";

/** The list below the field shows which rule is missing. */
export const toPasswordError = (
  password: string,
  schemaError: string | undefined,
): string | undefined => {
  if (!schemaError) return undefined;
  return PASSWORD_RULES.every((rule) => isPasswordRuleMet(rule, password))
    ? schemaError
    : PASSWORD_RULES_FIELD_ERROR;
};
