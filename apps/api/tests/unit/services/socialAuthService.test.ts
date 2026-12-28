import { StatusCodes } from "http-status-codes";

import { getPrismaClient, Role } from "@repo/db";

import { verifyIdToken } from "../../../src/lib/oidc/verifyIdToken";
import nonceService from "../../../src/services/nonceService";

import {
  asPrismaClient,
  createPrismaMock,
  prismaError,
  type PrismaMock,
} from "../helpers/prismaMock";

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("../../../src/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("../../../src/lib/oidc/verifyIdToken", () => ({
  verifyIdToken: vi.fn(),
}));
vi.mock("../../../src/services/nonceService", () => ({
  default: { createNonce: vi.fn(), consumeNonce: vi.fn() },
}));
vi.mock("../../../src/services/emailVerificationService", () => ({
  default: { deleteIfAbandoned: vi.fn() },
}));
vi.mock("../../../src/services/refreshTokenService", () => ({
  default: { createRefreshToken: () => Promise.resolve("raw-refresh-token") },
}));

const { default: socialAuthService } =
  await import("../../../src/services/socialAuthService");

const CREDENTIAL = { provider: "GOOGLE", idToken: "id-token" } as const;
const CLAIMS = {
  providerUserId: "google-1",
  nonce: "nonce-1",
  verifiedEmail: "user@example.com",
  name: "Test User",
};
const USER = {
  id: 1,
  uuid: "uuid-1",
  email: "user@example.com",
  fullName: "Test User",
  username: "user1234",
  createdAt: new Date(),
  role: Role.USER,
  emailVerifiedAt: new Date(),
  sessionVersion: 0,
};

let prisma: PrismaMock;

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  vi.mocked(verifyIdToken).mockResolvedValue(CLAIMS);
  vi.mocked(nonceService.consumeNonce).mockResolvedValue(true);
  prisma.userIdentity.findUnique.mockResolvedValue(null);
  prisma.user.findUnique.mockResolvedValue(null);
  prisma.user.create.mockResolvedValue(USER);
});

describe("socialAuthService.signIn", () => {
  it("doesn't consume a nonce for a rejected token", async () => {
    vi.mocked(verifyIdToken).mockResolvedValue(null);

    await expect(socialAuthService.signIn(CREDENTIAL)).rejects.toMatchObject({
      status: StatusCodes.UNAUTHORIZED,
    });
    expect(nonceService.consumeNonce).not.toHaveBeenCalled();
  });

  it("returns 503 when the provider's keys can't be loaded", async () => {
    vi.mocked(verifyIdToken).mockRejectedValue(new TypeError("fetch failed"));

    await expect(socialAuthService.signIn(CREDENTIAL)).rejects.toMatchObject({
      status: StatusCodes.SERVICE_UNAVAILABLE,
    });
  });

  it("returns 503 and creates nothing when Redis is down", async () => {
    vi.mocked(nonceService.consumeNonce).mockRejectedValue(new Error("down"));

    await expect(socialAuthService.signIn(CREDENTIAL)).rejects.toMatchObject({
      status: StatusCodes.SERVICE_UNAVAILABLE,
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("signs in to the user a simultaneous request just created", async () => {
    prisma.userIdentity.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ user: USER });
    prisma.user.create.mockRejectedValue(prismaError("P2002"));

    await expect(socialAuthService.signIn(CREDENTIAL)).resolves.toMatchObject({
      user: { uuid: USER.uuid, isEmailVerified: true },
      isNewUser: false,
    });
  });

  it("reports a username conflict when the email is free", async () => {
    prisma.user.create.mockRejectedValue(prismaError("P2002"));

    await expect(socialAuthService.signIn(CREDENTIAL)).rejects.toMatchObject({
      status: StatusCodes.CONFLICT,
      message: "Username already taken",
    });
  });

  it("rethrows an unexpected database error", async () => {
    const error = new Error("network down");
    prisma.user.create.mockRejectedValue(error);

    await expect(socialAuthService.signIn(CREDENTIAL)).rejects.toBe(error);
  });
});

describe("socialAuthService.createNonce", () => {
  it("returns 503 when Redis is down", async () => {
    vi.mocked(nonceService.createNonce).mockRejectedValue(new Error("down"));

    await expect(socialAuthService.createNonce()).rejects.toMatchObject({
      status: StatusCodes.SERVICE_UNAVAILABLE,
    });
  });
});
