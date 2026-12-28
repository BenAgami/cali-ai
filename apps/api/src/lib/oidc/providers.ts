import { createRemoteJWKSet, type JWTVerifyGetKey } from "jose";

import type { SocialProvider } from "@repo/common";

import { env } from "../../config/env";

export type OidcProviderConfig = {
  issuers: string[];
  /** Our own client IDs; a token issued to any other app is rejected. */
  audiences: string[];
  algorithms: string[];
  getKey: JWTVerifyGetKey;
};

export const oidcProviders: Record<SocialProvider, OidcProviderConfig> = {
  GOOGLE: {
    issuers: ["https://accounts.google.com", "accounts.google.com"],
    audiences: env.googleClientIds,
    algorithms: ["RS256"],
    getKey: createRemoteJWKSet(
      new URL("https://www.googleapis.com/oauth2/v3/certs"),
    ),
  },
};
