import jwt from "jsonwebtoken";
import { API_ERROR_CODES } from "@repo/common";
import { Role } from "@repo/db";

import {
  authenticateAllowingUnverified,
  authenticateToken,
} from "../../../../src/middlewares/auth/authentication";
import { ForbiddenError, UnauthorizedError } from "../../../../src/errors";
import { env } from "../../../../src/config/env";
import userService from "../../../../src/services/userService";

import {
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../helpers/expressMocks";

vi.mock("../../../../src/services/userService", () => ({
  default: { isCurrentSession: vi.fn() },
}));

const signed = (options: jwt.SignOptions = {}, secret = env.jwt.secret) =>
  jwt.sign(
    { sub: "uuid-1", role: Role.USER, isEmailVerified: true },
    secret,
    options,
  );

/** Without a value, the token has no claim, like one issued before it existed. */
const signedWithClaim = (isEmailVerified?: boolean) =>
  jwt.sign({ sub: "uuid-1", role: Role.USER, isEmailVerified }, env.jwt.secret);

const run = async (
  authorization?: string,
  authenticate = authenticateToken,
) => {
  const req = createMockRequest({
    headers: authorization ? { authorization } : {},
  });
  const next = createMockNext();

  const error: unknown = await authenticate(
    req,
    createMockResponse(),
    next,
  ).then(
    () => undefined,
    (reason: unknown) => reason,
  );

  return { req, next, error };
};

beforeEach(() => {
  vi.mocked(userService.isCurrentSession).mockResolvedValue(true);
});

describe("authenticateToken", () => {
  describe("header parsing", () => {
    it.for([
      ["the header is absent", undefined],
      ["the scheme is not Bearer", "Basic abc"],
      ["the header is exactly 'Bearer'", "Bearer"],
    ])("rejects when %s", async ([_label, authorization]) => {
      const { error } = await run(authorization);

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe(
        "Authorization header missing or malformed",
      );
    });
  });

  describe("token verification", () => {
    it("populates req.user and calls next cleanly for a valid token", async () => {
      const { req, next } = await run(`Bearer ${signed()}`);

      expect(req.user?.sub).toBe("uuid-1");
      expect(req.user?.role).toBe(Role.USER);
      expect(next).toHaveBeenCalledWith();
    });

    it("returns 401 for a token signed with a different secret", async () => {
      const { error } = await run(
        `Bearer ${signed({}, "a-completely-different-secret")}`,
      );

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe("Invalid token");
    });

    it("returns 401 for a malformed token", async () => {
      const { error } = await run("Bearer not-a-jwt");

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe("Invalid token");
    });

    it("returns 401 for an expired token", async () => {
      const { error } = await run(`Bearer ${signed({ expiresIn: "-1s" })}`);

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe("Token expired");
    });

    it("leaves req.user unset when verification fails", async () => {
      const { req } = await run("Bearer not-a-jwt");

      expect(req.user).toBeUndefined();
    });
  });

  describe("user lookup", () => {
    it("returns 401 when the user is gone or the version is stale", async () => {
      vi.mocked(userService.isCurrentSession).mockResolvedValue(false);

      const { req, next, error } = await run(`Bearer ${signed()}`);

      expect(userService.isCurrentSession).toHaveBeenCalledWith("uuid-1", 0);
      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe("Invalid token");
      expect(req.user).toBeUndefined();
      expect(next).not.toHaveBeenCalled();
    });

    it.for([
      ["the claim", 4, 4],
      ["version 0 without the claim", undefined, 0],
    ] as const)(
      "looks the session up by %s",
      async ([_label, sessionVersion, expected]) => {
        const token = jwt.sign(
          {
            sub: "uuid-1",
            role: Role.USER,
            isEmailVerified: true,
            sessionVersion,
          },
          env.jwt.secret,
        );

        const { next } = await run(`Bearer ${token}`);

        expect(userService.isCurrentSession).toHaveBeenCalledWith(
          "uuid-1",
          expected,
        );
        expect(next).toHaveBeenCalledWith();
      },
    );

    it("returns 401 without a lookup when the token names no user", async () => {
      const token = jwt.sign({ role: Role.USER }, env.jwt.secret);

      const { error } = await run(`Bearer ${token}`);

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect(userService.isCurrentSession).not.toHaveBeenCalled();
    });
  });

  describe("email verification", () => {
    it.for([
      ["false", false],
      ["missing", undefined],
    ] as const)("returns 403 when the claim is %s", async ([_label, claim]) => {
      const { req, next, error } = await run(
        `Bearer ${signedWithClaim(claim)}`,
      );

      expect(error).toBeInstanceOf(ForbiddenError);
      expect(error).toMatchObject({ code: API_ERROR_CODES.EMAIL_NOT_VERIFIED });
      expect(req.user).toBeUndefined();
      expect(next).not.toHaveBeenCalled();
    });
  });
});

describe("authenticateAllowingUnverified", () => {
  it.for([
    ["true", true],
    ["false", false],
    ["missing", undefined],
  ] as const)("accepts a token whose claim is %s", async ([_label, claim]) => {
    const { req, next } = await run(
      `Bearer ${signedWithClaim(claim)}`,
      authenticateAllowingUnverified,
    );

    expect(req.user?.sub).toBe("uuid-1");
    expect(next).toHaveBeenCalledWith();
  });

  it("still returns 401 for an invalid token", async () => {
    const { error } = await run(
      "Bearer not-a-jwt",
      authenticateAllowingUnverified,
    );

    expect(error).toBeInstanceOf(UnauthorizedError);
  });
});
