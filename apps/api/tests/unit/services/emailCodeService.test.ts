import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient } from "@repo/db";

import { NotFoundError, ServiceUnavailableError } from "../../../src/errors";
import type { EmailJobData } from "../../../src/lib/queues";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

const mockAdd = vi.hoisted(() => vi.fn());
const mockLogger = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("../../../src/lib/queues", () => ({
  emailQueue: { add: mockAdd },
  SEND_EMAIL_JOB_NAME: "send-email",
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

const { EmailCodeService } =
  await import("../../../src/services/emailCodeService");

const USER_ID = 7;
const PURPOSE = "EMAIL_VERIFICATION";
const NOW = new Date("2026-12-21T12:00:00.000Z");

type StoredCode = { codeHash: string; createdAt: Date; expiresAt: Date };

let prisma: PrismaMock;
let service: InstanceType<typeof EmailCodeService>;

const issuedCode = (): string => {
  const data = mockAdd.mock.calls.at(-1)?.[1] as EmailJobData;
  if (!("code" in data.variables)) throw new Error("No code was queued");
  return data.variables.code;
};

const storedCode = (): StoredCode =>
  (prisma.emailCode.create.mock.calls.at(-1)?.[0] as { data: StoredCode }).data;

/** Answers `findFirst` from the stored code, honouring its cooldown filter. */
const stubStoredCode = () => {
  prisma.emailCode.findFirst.mockImplementation(
    ({ where }: { where: { createdAt?: { gt: Date } } }) => {
      const stored = storedCode();
      const isExcluded =
        where.createdAt && stored.createdAt <= where.createdAt.gt;
      return Promise.resolve(
        isExcluded ? null : { id: 1, attempts: 0, consumedAt: null, ...stored },
      );
    },
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW });
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue({ email: "user@example.com" });
  prisma.emailCode.findFirst.mockResolvedValue(null);
  prisma.emailCode.count.mockResolvedValue(0);
  prisma.emailCode.aggregate.mockResolvedValue({ _sum: { attempts: null } });
  prisma.emailCode.create.mockResolvedValue({ id: 1 });
  prisma.emailCode.updateMany.mockResolvedValue({ count: 1 });
  mockAdd.mockResolvedValue({});
  service = new EmailCodeService();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("EmailCodeService.issueCode", () => {
  it.for([
    ["EMAIL_VERIFICATION", "verification-code"],
    ["PASSWORD_RESET", "password-reset-code"],
    ["ACCOUNT_DELETION", "deletion-code"],
  ] as const)("queues the email for %s", async ([purpose, template]) => {
    await service.issueCode(USER_ID, purpose);

    expect(mockAdd).toHaveBeenCalledWith(
      "send-email",
      {
        to: "user@example.com",
        codeId: 1,
        template,
        variables: {
          code: expect.stringMatching(/^\d{6}$/) as string,
          expiresInMinutes: 10,
        },
      },
      { jobId: expect.stringMatching(/^email-/) as string },
    );
  });

  it("stores a keyed hash, never the code itself", async () => {
    await service.issueCode(USER_ID, PURPOSE);

    const stored = storedCode();
    expect(stored.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(issuedCode());
    expect(stored.expiresAt).toEqual(new Date("2026-12-21T12:10:00.000Z"));
  });

  it("rejects a second code until the cooldown has passed", async () => {
    await service.issueCode(USER_ID, PURPOSE);
    stubStoredCode();

    vi.advanceTimersByTime(59_999);
    await expect(service.issueCode(USER_ID, PURPOSE)).rejects.toMatchObject({
      status: StatusCodes.TOO_MANY_REQUESTS,
      code: API_ERROR_CODES.EMAIL_CODE_COOLDOWN,
    });
    expect(mockAdd).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await service.issueCode(USER_ID, PURPOSE);
    expect(mockAdd).toHaveBeenCalledTimes(2);
  });

  it("can skip the cooldown, but not the daily limit", async () => {
    await service.issueCode(USER_ID, PURPOSE);
    stubStoredCode();
    const options = { shouldSkipCooldown: true };

    await service.issueCode(USER_ID, PURPOSE, options);
    expect(mockAdd).toHaveBeenCalledTimes(2);

    prisma.emailCode.count.mockResolvedValue(10);
    await expect(
      service.issueCode(USER_ID, PURPOSE, options),
    ).rejects.toMatchObject({
      code: API_ERROR_CODES.EMAIL_CODE_DAILY_LIMIT_REACHED,
    });
  });

  it("rejects an unknown user", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.issueCode(USER_ID, PURPOSE)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it("keeps the code when its email can't be queued", async () => {
    mockAdd.mockRejectedValue(new Error("redis down"));

    await expect(service.issueCode(USER_ID, PURPOSE)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );

    expect(prisma.emailCode.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.emailCode.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: USER_ID,
        purpose: PURPOSE,
        createdAt: { lt: new Date("2026-12-20T12:00:00.000Z") },
      },
    });
    expect(JSON.stringify(mockLogger.error.mock.calls)).not.toContain(
      issuedCode(),
    );
  });
});

describe("EmailCodeService.verifyCode", () => {
  beforeEach(async () => {
    await service.issueCode(USER_ID, PURPOSE);
    stubStoredCode();
  });

  it("accepts the code until it expires", async () => {
    vi.advanceTimersByTime(10 * 60_000 - 1);
    await expect(
      service.verifyCode(USER_ID, PURPOSE, issuedCode()),
    ).resolves.toBeUndefined();

    vi.advanceTimersByTime(1);
    await expect(
      service.verifyCode(USER_ID, PURPOSE, issuedCode()),
    ).rejects.toMatchObject({
      status: StatusCodes.BAD_REQUEST,
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });
  });

  it("rejects the right code when another request used it first", async () => {
    prisma.emailCode.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.verifyCode(USER_ID, PURPOSE, issuedCode()),
    ).rejects.toMatchObject({ code: API_ERROR_CODES.INVALID_EMAIL_CODE });
  });
});
