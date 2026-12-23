import type { EmailContent } from "../types";
import {
  deletionCodeEmail,
  passwordResetCodeEmail,
  verificationCodeEmail,
  type CodeEmailVariables,
} from "./codeEmails";
import { accountDeletedEmail, passwordChangedEmail } from "./noticeEmails";

type NoVariables = Record<string, never>;

type EmailTemplateVariables = {
  "verification-code": CodeEmailVariables;
  "password-reset-code": CodeEmailVariables;
  "deletion-code": CodeEmailVariables;
  "password-changed": NoVariables;
  "account-deleted": NoVariables;
};

export type EmailTemplateId = keyof EmailTemplateVariables;

/** A template ID paired with the variables that template needs. */
export type TemplatedEmail<T extends EmailTemplateId = EmailTemplateId> = {
  [Id in T]: { template: Id; variables: EmailTemplateVariables[Id] };
}[T];

const EMAIL_TEMPLATES: {
  [Id in EmailTemplateId]: (
    variables: EmailTemplateVariables[Id],
  ) => EmailContent;
} = {
  "verification-code": verificationCodeEmail,
  "password-reset-code": passwordResetCodeEmail,
  "deletion-code": deletionCodeEmail,
  "password-changed": passwordChangedEmail,
  "account-deleted": accountDeletedEmail,
};

export const renderEmail = <T extends EmailTemplateId>({
  template,
  variables,
}: {
  template: T;
  variables: EmailTemplateVariables[T];
}): EmailContent => EMAIL_TEMPLATES[template](variables);
