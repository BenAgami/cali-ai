import { z } from "zod";

export const AI_CONSENT_VERSION = "2026-11-08";

export const aiConsentSchema = z.object({
  version: z.literal(AI_CONSENT_VERSION),
});
export type AiConsentValues = z.infer<typeof aiConsentSchema>;
