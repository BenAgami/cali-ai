import { z } from "zod";

export const AI_CONSENT_VERSION = "2026-12-31";

export const aiConsentSchema = z.object({
  version: z.literal(AI_CONSENT_VERSION),
});
export type AiConsentValues = z.infer<typeof aiConsentSchema>;

/** Both are null without consent, also after it was withdrawn. */
export const aiConsentStatusSchema = z.object({
  aiConsentVersion: z.string().nullable(),
  aiConsentAt: z.string().nullable(),
});
export type AiConsentStatus = z.infer<typeof aiConsentStatusSchema>;
