import { SUGGESTED_EMAIL_DOMAINS } from "../constants/emailDomains";

const EMAIL_WITH_PARTIAL_DOMAIN = /^[^\s@]+@([^\s@]*)$/;

/**
 * What is still missing from an email whose domain is being typed: "mail.com"
 * for "ben@g". Empty when there is nothing to suggest.
 */
export const getEmailCompletion = (email: string): string => {
  const typedDomain = EMAIL_WITH_PARTIAL_DOMAIN.exec(email)?.[1]?.toLowerCase();
  if (typedDomain === undefined) return "";

  const domain = SUGGESTED_EMAIL_DOMAINS.find((candidate) =>
    candidate.startsWith(typedDomain),
  );
  return domain?.slice(typedDomain.length) ?? "";
};
