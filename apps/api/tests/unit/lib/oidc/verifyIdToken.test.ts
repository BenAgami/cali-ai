import { createLocalJWKSet, errors, SignJWT, UnsecuredJWT } from "jose";

import type { OidcProviderConfig } from "../../../../src/lib/oidc/providers";
import { verifyIdToken } from "../../../../src/lib/oidc/verifyIdToken";

import {
  createIdTokenIssuer,
  TEST_AUDIENCE,
  TEST_ISSUER,
} from "../../helpers/idTokenIssuer";

const CLAIMS = {
  sub: "google-1",
  nonce: "nonce-1",
  email: "user@example.com",
  email_verified: true,
  name: "Test User",
};

let issuer: Awaited<ReturnType<typeof createIdTokenIssuer>>;
let config: OidcProviderConfig;

beforeAll(async () => {
  issuer = await createIdTokenIssuer();
  config = {
    issuers: [TEST_ISSUER],
    audiences: [TEST_AUDIENCE],
    algorithms: ["RS256"],
    getKey: createLocalJWKSet(issuer.jwks),
  };
});

describe("verifyIdToken", () => {
  it("returns the claims of a valid token", async () => {
    const token = await issuer.sign({ claims: CLAIMS });

    await expect(verifyIdToken(token, config)).resolves.toEqual({
      providerUserId: "google-1",
      nonce: "nonce-1",
      verifiedEmail: "user@example.com",
      name: "Test User",
    });
  });

  it.for([
    ["a wrong audience", { audience: "another-app" }],
    ["a wrong issuer", { issuer: "https://evil.example.com" }],
    ["an expired token", { expiresAt: Math.floor(Date.now() / 1000) - 60 }],
    ["a missing nonce", { claims: { ...CLAIMS, nonce: undefined } }],
    ["an empty nonce", { claims: { ...CLAIMS, nonce: "" } }],
    ["a missing subject", { claims: { ...CLAIMS, sub: undefined } }],
  ] as const)("rejects %s", async ([_label, options]) => {
    const token = await issuer.sign({ claims: CLAIMS, ...options });

    await expect(verifyIdToken(token, config)).resolves.toBeNull();
  });

  it("rejects a token signed with another key", async () => {
    const otherIssuer = await createIdTokenIssuer();
    const token = await otherIssuer.sign({ claims: CLAIMS });

    await expect(verifyIdToken(token, config)).resolves.toBeNull();
  });

  it("rejects an algorithm outside the allowlist", async () => {
    const token = await new SignJWT(CLAIMS)
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(TEST_ISSUER)
      .setAudience(TEST_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a".repeat(32)));

    await expect(verifyIdToken(token, config)).resolves.toBeNull();
  });

  it("rejects an unsigned token", async () => {
    const token = new UnsecuredJWT(CLAIMS)
      .setIssuer(TEST_ISSUER)
      .setAudience(TEST_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .encode();

    await expect(verifyIdToken(token, config)).resolves.toBeNull();
  });

  it("rejects a string that isn't a JWT", async () => {
    await expect(verifyIdToken("not-a-jwt", config)).resolves.toBeNull();
  });

  it.for([
    [true, "user@example.com"],
    ["true", "user@example.com"],
    [false, null],
    ["false", null],
    [undefined, null],
  ] as const)(
    "maps email_verified %j to the email %j",
    async ([isVerified, expected]) => {
      const token = await issuer.sign({
        claims: { ...CLAIMS, email_verified: isVerified },
      });

      const claims = await verifyIdToken(token, config);

      expect(claims?.verifiedEmail).toBe(expected);
    },
  );

  it("returns null for a missing email and a blank name", async () => {
    const token = await issuer.sign({
      claims: { ...CLAIMS, email: undefined, name: "  " },
    });

    await expect(verifyIdToken(token, config)).resolves.toMatchObject({
      verifiedEmail: null,
      name: null,
    });
  });

  it.for([
    ["the key request times out", new errors.JWKSTimeout()],
    ["the key endpoint returns an error", new errors.JOSEError("Not 200")],
    ["the key endpoint returns malformed keys", new errors.JWKSInvalid()],
    ["the network is down", new TypeError("fetch failed")],
  ] as const)(
    "throws instead of rejecting when %s",
    async ([_label, error]) => {
      const token = await issuer.sign({ claims: CLAIMS });
      const getKey = () => Promise.reject(error);

      await expect(verifyIdToken(token, { ...config, getKey })).rejects.toBe(
        error,
      );
    },
  );

  it("refuses to verify when no client ID is configured", async () => {
    const token = await issuer.sign({ claims: CLAIMS });

    await expect(
      verifyIdToken(token, { ...config, audiences: [] }),
    ).rejects.toThrow("No client IDs are configured");
  });
});
