import { exportJWK, generateKeyPair, SignJWT, type JWK } from "jose";

export const TEST_ISSUER = "https://accounts.google.com";
export const TEST_AUDIENCE = "test-google-client-id";

const KEY_ID = "test-key";

type TokenOptions = {
  claims?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresAt?: number | string;
};

/** Signs ID tokens with a locally generated key, like a provider would. */
export const createIdTokenIssuer = async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: KEY_ID };

  const sign = ({
    claims = {},
    issuer = TEST_ISSUER,
    audience = TEST_AUDIENCE,
    expiresAt = "1h",
  }: TokenOptions = {}): Promise<string> =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: KEY_ID })
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(expiresAt)
      .sign(privateKey);

  return { jwks: { keys: [jwk] }, sign };
};
