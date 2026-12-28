import bcrypt from "bcrypt";

import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient, Role } from "@repo/db";

import {
  ServiceUnavailableError,
  TooManyRequestsError,
} from "../../../src/errors";
import emailCodeService, {
  createInvalidCodeError,
} from "../../../src/services/emailCodeService";
import refreshTokenService from "../../../src/services/refreshTokenService";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

const { mockLogger, mockEmailQueue } = vi.hoisted(() => ({
  mockLogger: { info: vi.fn(), error: vi.fn() },
  mockEmailQueue: { add: vi.fn() },
}));

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("bcrypt", () => ({ default: { hash: vi.fn(), compare: vi.fn() } }));
vi.mock("../../../src/lib/queues", () => ({
  SEND_EMAIL_JOB_NAME: "send-email",
  emailQueue: mockEmailQueue,
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

const { PasswordResetService } =
  await import("../../../src/services/passwordResetService");

const EMAIL = "user@example.com";
const resetValues = {
  email: " USER@example.com ",
  code: "123456",
  newPassword: "NewPassword123!",
};
const updatedUser = {
  id: 1,
  uuid: "uuid-1",
  role: Role.USER,
  email: EMAIL,
  emailVerifiedAt: new Date(),
  sessionVersion: 1,
};

let prisma: PrismaMock;
const service = new PasswordResetService();

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue({
    id: 1,
    email: EMAIL,
    passwordHash: "current-hash",
  });
  prisma.user.updateMany.mockResolvedValue({ count: 1 });
  prisma.user.findUniqueOrThrow.mockResolvedValue(updatedUser);
  mockEmailQueue.add.mockResolvedValue({});
  vi.mocked(bcrypt.hash).mockResolvedValue("new-hash" as never);
  vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
  vi.spyOn(emailCodeService, "issueCode").mockResolvedValue();
  vi.spyOn(emailCodeService, "verifyCode").mockResolvedValue();
  vi.spyOn(emailCodeService, "consumeCode").mockResolvedValue();
  vi.spyOn(refreshTokenService, "createRefreshToken").mockResolvedValue("raw");
});

describe("PasswordResetService.trySendCode", () => {
  it("sends a code to the account with the normalized email", async () => {
    await service.trySendCode(" USER@example.com ");

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: EMAIL },
      select: { id: true },
    });
    expect(emailCodeService.issueCode).toHaveBeenCalledWith(
      1,
      "PASSWORD_RESET",
    );
  });

  it("does nothing for an unknown email", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await service.trySendCode(EMAIL);

    expect(emailCodeService.issueCode).not.toHaveBeenCalled();
    expect(mockLogger.info).not.toHaveBeenCalled();
    expect(mockLogger.error).not.toHaveBeenCalled();
  });

  it.for([
    ["info", "a cooldown or daily limit", new TooManyRequestsError("limit")],
    ["error", "a queueing failure", new ServiceUnavailableError("queue")],
  ] as const)(
    "logs at %s and doesn't reject on %s",
    async ([level, _label, err]) => {
      vi.mocked(emailCodeService.issueCode).mockRejectedValue(err);

      await expect(service.trySendCode(EMAIL)).resolves.toBeUndefined();

      expect(mockLogger[level]).toHaveBeenCalledExactlyOnceWith(
        { err, userId: 1 },
        expect.not.stringContaining(EMAIL),
      );
      const otherLevel = level === "info" ? "error" : "info";
      expect(mockLogger[otherLevel]).not.toHaveBeenCalled();
    },
  );

  it("logs a failed lookup and doesn't reject", async () => {
    const err = new Error("database down");
    prisma.user.findUnique.mockRejectedValue(err);

    await expect(service.trySendCode(EMAIL)).resolves.toBeUndefined();

    expect(mockLogger.error).toHaveBeenCalledExactlyOnceWith(
      { err, userId: undefined },
      expect.any(String),
    );
  });
});

describe("PasswordResetService.confirmReset", () => {
  it("doesn't check or hash the password when the code is rejected", async () => {
    vi.mocked(emailCodeService.verifyCode).mockRejectedValue(
      createInvalidCodeError(),
    );

    await expect(service.confirmReset(resetValues)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });

    expect(bcrypt.compare).not.toHaveBeenCalled();
    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("refuses the current password without using up the code", async () => {
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never);

    await expect(service.confirmReset(resetValues)).rejects.toMatchObject({
      code: API_ERROR_CODES.PASSWORD_UNCHANGED,
    });

    expect(bcrypt.compare).toHaveBeenCalledWith(
      resetValues.newPassword,
      "current-hash",
    );
    expect(emailCodeService.verifyCode).toHaveBeenCalledExactlyOnceWith(
      1,
      "PASSWORD_RESET",
      resetValues.code,
      { shouldConsume: false },
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("sets a first password for a user who has none", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: EMAIL,
      passwordHash: null,
    });

    await service.confirmReset(resetValues);

    expect(bcrypt.compare).not.toHaveBeenCalled();
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 1, email: EMAIL },
      data: { passwordHash: "new-hash", sessionVersion: { increment: 1 } },
    });
  });

  it("hashes the password before the transaction starts", async () => {
    await service.confirmReset(resetValues);

    expect(vi.mocked(bcrypt.hash).mock.invocationCallOrder[0]).toBeLessThan(
      prisma.$transaction.mock.invocationCallOrder[0],
    );
  });

  it("rejects the code when the email changed after it was checked", async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.confirmReset(resetValues)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });

    expect(prisma.user.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: 1, email: EMAIL },
      data: { passwordHash: "new-hash", sessionVersion: { increment: 1 } },
    });
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(mockEmailQueue.add).not.toHaveBeenCalled();
    expect(refreshTokenService.createRefreshToken).not.toHaveBeenCalled();
  });

  it("queues the notice and signs in with the new session version", async () => {
    const session = await service.confirmReset(resetValues);

    expect(mockEmailQueue.add).toHaveBeenCalledWith(
      "send-email",
      { to: EMAIL, template: "password-changed", variables: {} },
      { jobId: expect.any(String) as string },
    );
    expect(refreshTokenService.createRefreshToken).toHaveBeenCalledWith(
      1,
      1,
      prisma,
    );
    expect(session.user).not.toHaveProperty("sessionVersion");
  });

  it("succeeds when the notice can't be queued", async () => {
    const err = new Error("redis down");
    mockEmailQueue.add.mockRejectedValue(err);

    const session = await service.confirmReset(resetValues);

    expect(session.refreshToken).toBe("raw");
    expect(mockLogger.error).toHaveBeenCalledExactlyOnceWith(
      { err, userId: 1 },
      expect.any(String),
    );
  });
});
