import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient, Role } from "@repo/db";

import { TooManyRequestsError } from "../../../src/errors";
import emailCodeService from "../../../src/services/emailCodeService";
import refreshTokenService from "../../../src/services/refreshTokenService";

import {
  asPrismaClient,
  createPrismaMock,
  prismaError,
  type PrismaMock,
} from "../helpers/prismaMock";

const mockLogger = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("../../../src/lib/queues", () => ({}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

const { EmailVerificationService } =
  await import("../../../src/services/emailVerificationService");

const UUID = "uuid-1";
const unverifiedUser = {
  id: 1,
  uuid: UUID,
  role: Role.USER,
  email: "old@example.com",
  emailVerifiedAt: null,
  sessionVersion: 0,
};

let prisma: PrismaMock;
const service = new EmailVerificationService();

beforeEach(() => {
  vi.restoreAllMocks();
  mockLogger.error.mockReset();
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue(unverifiedUser);
  prisma.user.updateMany.mockResolvedValue({ count: 1 });
  vi.spyOn(emailCodeService, "issueCode").mockResolvedValue();
  vi.spyOn(emailCodeService, "verifyCode").mockResolvedValue();
  vi.spyOn(refreshTokenService, "createRefreshToken").mockResolvedValue("raw");
});

describe("EmailVerificationService.confirmEmail", () => {
  it("rejects the code when the email changed after it was checked", async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.confirmEmail(UUID, "123456")).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });

    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 1, email: "old@example.com", emailVerifiedAt: null },
      data: { emailVerifiedAt: expect.any(Date) as Date },
    });
    expect(refreshTokenService.createRefreshToken).not.toHaveBeenCalled();
  });

  it("keeps the session version read before the code was checked", async () => {
    // A password reset right after the update must not hand this caller a
    // session of the new version.
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      ...unverifiedUser,
      emailVerifiedAt: new Date(),
      sessionVersion: 1,
    });

    await service.confirmEmail(UUID, "123456");

    expect(refreshTokenService.createRefreshToken).toHaveBeenCalledWith(1, 0);
  });
});

describe("EmailVerificationService.changeEmail", () => {
  it("still changes the email when the code can't be sent", async () => {
    vi.mocked(emailCodeService.issueCode).mockRejectedValue(
      new TooManyRequestsError("limit"),
    );

    const result = await service.changeEmail(UUID, " NEW@example.com ");

    expect(result).toEqual({ email: "new@example.com", isCodeSent: false });
    expect(mockLogger.error).toHaveBeenCalledTimes(1);
  });

  it("keeps the cooldown when the address stays the same", async () => {
    await service.changeEmail(UUID, "OLD@example.com");

    expect(prisma.user.updateMany).not.toHaveBeenCalled();
    expect(emailCodeService.issueCode).toHaveBeenCalledWith(
      1,
      "EMAIL_VERIFICATION",
      { shouldSkipCooldown: false },
    );
  });

  it("rejects when the user was verified in the meantime", async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.changeEmail(UUID, "new@example.com"),
    ).rejects.toMatchObject({ code: API_ERROR_CODES.EMAIL_ALREADY_VERIFIED });
    expect(emailCodeService.issueCode).not.toHaveBeenCalled();
  });

  it("maps a unique violation to EMAIL_TAKEN", async () => {
    prisma.user.updateMany.mockRejectedValue(prismaError("P2002"));

    await expect(
      service.changeEmail(UUID, "new@example.com"),
    ).rejects.toMatchObject({ code: API_ERROR_CODES.EMAIL_TAKEN });
    expect(emailCodeService.issueCode).not.toHaveBeenCalled();
  });
});

describe("EmailVerificationService.deleteIfAbandoned", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("deletes only an unverified account with no code in the last code lifetime", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-26T12:00:00Z") });
    prisma.user.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.deleteIfAbandoned(1)).resolves.toBe(true);

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.user.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 1,
        emailVerifiedAt: null,
        createdAt: { lt: new Date("2026-12-26T11:50:00Z") },
        emailCodes: {
          none: {
            purpose: "EMAIL_VERIFICATION",
            expiresAt: { gt: new Date("2026-12-26T12:00:00Z") },
          },
        },
      },
    });
  });

  it("reports when the account is kept", async () => {
    prisma.user.deleteMany.mockResolvedValue({ count: 0 });

    await expect(service.deleteIfAbandoned(1)).resolves.toBe(false);
  });
});

describe("EmailVerificationService.deleteExpiredUnverified", () => {
  it("deletes unverified accounts older than a week that have no live code", async () => {
    const now = new Date("2026-12-26T12:00:00Z");
    prisma.user.deleteMany.mockResolvedValue({ count: 2 });

    await expect(service.deleteExpiredUnverified(now)).resolves.toBe(2);

    expect(prisma.user.deleteMany).toHaveBeenCalledWith({
      where: {
        emailVerifiedAt: null,
        createdAt: { lt: new Date("2026-12-19T12:00:00Z") },
        emailCodes: {
          none: { purpose: "EMAIL_VERIFICATION", expiresAt: { gt: now } },
        },
      },
    });
  });
});
