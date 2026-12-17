import jwt from "jsonwebtoken";
import { Role } from "@repo/db";

import authenticateToken from "../../../../src/middlewares/auth/authentication";
import { UnauthorizedError } from "../../../../src/errors";
import { env } from "../../../../src/config/env";
import userService from "../../../../src/services/userService";

import {
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../helpers/expressMocks";

vi.mock("../../../../src/services/userService", () => ({
  default: { isExistingUser: vi.fn() },
}));

const signed = (options: jwt.SignOptions = {}, secret = env.jwt.secret) =>
  jwt.sign({ sub: "uuid-1", role: Role.USER }, secret, options);

const run = async (authorization?: string) => {
  const req = createMockRequest({
    headers: authorization ? { authorization } : {},
  });
  const next = createMockNext();

  const error: unknown = await authenticateToken(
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
  vi.mocked(userService.isExistingUser).mockResolvedValue(true);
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
    it("returns 401 when the token's user was deleted", async () => {
      vi.mocked(userService.isExistingUser).mockResolvedValue(false);

      const { req, next, error } = await run(`Bearer ${signed()}`);

      expect(userService.isExistingUser).toHaveBeenCalledWith("uuid-1");
      expect(error).toBeInstanceOf(UnauthorizedError);
      expect(req.user).toBeUndefined();
      expect(next).not.toHaveBeenCalled();
    });

    it("returns 401 without a lookup when the token names no user", async () => {
      const token = jwt.sign({ role: Role.USER }, env.jwt.secret);

      const { error } = await run(`Bearer ${token}`);

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect(userService.isExistingUser).not.toHaveBeenCalled();
    });
  });
});
