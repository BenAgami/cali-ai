import { errors, jwtVerify } from "jose";
import { z } from "zod";

import type { OidcProviderConfig } from "./providers";

const claimsSchema = z.object({
  sub: z.string().min(1),
  nonce: z.string().min(1),
  email: z.string().optional(),
  // Apple may send this claim as a string.
  email_verified: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((value) => value === true || value === "true"),
  name: z.string().optional(),
});

export type IdTokenClaims = {
  providerUserId: string;
  nonce: string;
  /** Null when the provider sent no email or hasn't verified it. */
  verifiedEmail: string | null;
  name: string | null;
};

/** Failures to load the provider's keys, which say nothing about the token. */
const isKeyFetchError = (error: unknown): boolean =>
  !(error instanceof errors.JOSEError) ||
  error instanceof errors.JWKSTimeout ||
  error instanceof errors.JWKSInvalid ||
  error.code === errors.JOSEError.code;

/**
 * Returns null for a token we don't accept, and throws when the provider's
 * keys can't be loaded. The caller must still consume the nonce.
 */
export const verifyIdToken = async (
  idToken: string,
  { issuers, audiences, algorithms, getKey }: OidcProviderConfig,
): Promise<IdTokenClaims | null> => {
  if (audiences.length === 0) {
    throw new Error("No client IDs are configured for this provider");
  }

  let payload: unknown;
  try {
    ({ payload } = await jwtVerify(idToken, getKey, {
      issuer: issuers,
      audience: audiences,
      algorithms,
      requiredClaims: ["sub", "exp", "iat", "nonce"],
    }));
  } catch (error) {
    if (isKeyFetchError(error)) throw error;
    return null;
  }

  const claims = claimsSchema.safeParse(payload);
  if (!claims.success) return null;

  const { sub, nonce, email, email_verified: isVerified, name } = claims.data;
  return {
    providerUserId: sub,
    nonce,
    verifiedEmail: email && isVerified ? email : null,
    name: name?.trim() || null,
  };
};
