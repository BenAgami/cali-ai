import jwt from "jsonwebtoken";
import { Role } from "@repo/db";

import optionalAuth from "../../../../src/middlewares/auth/optionalAuth";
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

beforeEach(() => {
  vi.mocked(userService.isCurrentSession).mockResolvedValue(true);
});

const signed = (options: jwt.SignOptions = {}) =>
  jwt.sign(
    {
      sub: "uuid-1",
      role: Role.USER,
      isEmailVerified: true,
      sessionVersion: 4,
    },
    env.jwt.secret,
    options,
  );

const run = async (authorization?: string) => {
  const req = createMockRequest({
    headers: authorization ? { authorization } : {},
  });
  const next = createMockNext();

  await optionalAuth(req, createMockResponse(), next);

  return { req, next };
};

describe("optionalAuth", () => {
  it("populates req.user for a valid token", async () => {
    const { req, next } = await run(`Bearer ${signed()}`);

    expect(req.user?.sub).toBe("uuid-1");
    expect(next).toHaveBeenCalledWith();
  });

  it.for([
    ["no header is present", undefined],
    ["the scheme is not Bearer", "Basic abc"],
    ["the token is malformed", "Bearer not-a-jwt"],
    [
      "the token is signed with a different secret",
      `Bearer ${jwt.sign({ sub: "x" }, "another-secret-entirely")}`,
    ],
  ])("continues anonymously when %s", async ([_label, authorization]) => {
    const { req, next } = await run(authorization);

    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(userService.isCurrentSession).not.toHaveBeenCalled();
  });

  it("continues anonymously when the session version is stale", async () => {
    vi.mocked(userService.isCurrentSession).mockResolvedValue(false);

    const { req, next } = await run(`Bearer ${signed()}`);

    expect(userService.isCurrentSession).toHaveBeenCalledWith("uuid-1", 4);
    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledWith();
  });

  it.for([
    ["false", false],
    ["missing", undefined],
  ] as const)(
    "continues anonymously when the email claim is %s",
    async ([_label, isEmailVerified]) => {
      const token = jwt.sign(
        { sub: "uuid-1", role: Role.ADMIN, isEmailVerified },
        env.jwt.secret,
      );

      const { req, next } = await run(`Bearer ${token}`);

      expect(req.user).toBeUndefined();
      expect(next).toHaveBeenCalledWith();
    },
  );

  it("continues anonymously for an expired token", async () => {
    const { req, next } = await run(`Bearer ${signed({ expiresIn: "-1s" })}`);

    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledWith();
  });
});
