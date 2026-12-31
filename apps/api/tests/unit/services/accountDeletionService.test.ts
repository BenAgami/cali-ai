import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";

import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient } from "@repo/db";

import {
  ForbiddenError,
  ServiceUnavailableError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../../../src/errors";
import emailCodeService, {
  createInvalidCodeError,
} from "../../../src/services/emailCodeService";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

const mockSend = vi.hoisted(() => vi.fn());
const mockAdd = vi.hoisted(() => vi.fn());
const mockEmailAdd = vi.hoisted(() => vi.fn());
const mockLogger = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }));

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("../../../src/lib/r2", () => ({ r2Client: { send: mockSend } }));
vi.mock("../../../src/lib/queues", () => ({
  accountCleanupQueue: { add: mockAdd },
  ACCOUNT_CLEANUP_JOB_NAME: "delete-user-files",
  emailQueue: { add: mockEmailAdd },
  SEND_EMAIL_JOB_NAME: "send-email",
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

const { AccountDeletionService } =
  await import("../../../src/services/accountDeletionService");

const USER = "uuid-1";
const EMAIL = "user@example.com";
const PREFIX = `avatars/${USER}/`;
const CODE = { code: "123456" };

let prisma: PrismaMock;
let service: InstanceType<typeof AccountDeletionService>;

beforeEach(() => {
  vi.resetAllMocks();
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue({
    id: 1,
    uuid: USER,
    email: EMAIL,
  });
  mockAdd.mockResolvedValue({});
  mockEmailAdd.mockResolvedValue({});
  vi.spyOn(emailCodeService, "issueCode").mockResolvedValue();
  vi.spyOn(emailCodeService, "verifyCode").mockResolvedValue();
  vi.spyOn(emailCodeService, "consumeCode").mockResolvedValue();
  service = new AccountDeletionService();
});

describe("AccountDeletionService.sendCode", () => {
  it("lets the code service's errors through", async () => {
    const err = new TooManyRequestsError("cooldown");
    vi.mocked(emailCodeService.issueCode).mockRejectedValue(err);

    await expect(service.sendCode(USER)).rejects.toBe(err);

    expect(emailCodeService.issueCode).toHaveBeenCalledWith(
      1,
      "ACCOUNT_DELETION",
    );
  });
});

describe("AccountDeletionService.deleteAccount", () => {
  it("queues the cleanup before deleting the user", async () => {
    await service.deleteAccount(USER, CODE);

    expect(mockAdd).toHaveBeenCalledWith(
      "delete-user-files",
      { userUuid: USER },
      { jobId: expect.stringMatching(/^account-cleanup-/) as string },
    );
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(mockAdd.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.delete.mock.invocationCallOrder[0],
    );
  });

  it("uses a new job ID for every request", async () => {
    await service.deleteAccount(USER, CODE);
    await service.deleteAccount(USER, CODE);

    const jobIds = mockAdd.mock.calls.map(
      (call) => (call[2] as { jobId: string }).jobId,
    );
    expect(new Set(jobIds).size).toBe(2);
  });

  it("changes nothing when the code is rejected", async () => {
    vi.mocked(emailCodeService.verifyCode).mockRejectedValue(
      createInvalidCodeError(),
    );

    await expect(service.deleteAccount(USER, CODE)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });
    expect(mockAdd).not.toHaveBeenCalled();
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("keeps the account when the code stops working after it was checked", async () => {
    vi.mocked(emailCodeService.consumeCode).mockRejectedValue(
      createInvalidCodeError(),
    );

    await expect(service.deleteAccount(USER, CODE)).rejects.toMatchObject({
      code: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(mockEmailAdd).not.toHaveBeenCalled();
  });

  it("queues the notice to the address read before the deletion", async () => {
    await service.deleteAccount(USER, CODE);

    expect(mockEmailAdd).toHaveBeenCalledWith(
      "send-email",
      { to: EMAIL, template: "account-deleted", variables: {} },
      { jobId: expect.any(String) as string },
    );
    expect(prisma.user.delete.mock.invocationCallOrder[0]).toBeLessThan(
      mockEmailAdd.mock.invocationCallOrder[0],
    );
  });

  it("succeeds when the notice can't be queued, without logging the address", async () => {
    const err = new Error("redis down");
    mockEmailAdd.mockRejectedValue(err);

    await expect(service.deleteAccount(USER, CODE)).resolves.toBeUndefined();

    expect(prisma.user.delete).toHaveBeenCalledTimes(1);
    expect(mockLogger.error).toHaveBeenCalledExactlyOnceWith(
      { err, userUuid: USER },
      expect.not.stringContaining(EMAIL),
    );
  });

  it("rejects with 401 when the user is already gone", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.deleteAccount(USER, CODE)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("deletes nothing and keeps the code when Redis rejects the job", async () => {
    mockAdd.mockRejectedValue(new Error("redis down"));

    await expect(service.deleteAccount(USER, CODE)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
    expect(emailCodeService.verifyCode).toHaveBeenCalledExactlyOnceWith(
      1,
      "ACCOUNT_DELETION",
      CODE.code,
      { shouldConsume: false },
    );
    expect(emailCodeService.consumeCode).not.toHaveBeenCalled();
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("deletes nothing when Redis never answers", async () => {
    vi.useFakeTimers();
    mockAdd.mockReturnValue(new Promise(() => {}));

    const assertion = expect(
      service.deleteAccount(USER, CODE),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;
    vi.useRealTimers();

    expect(prisma.user.delete).not.toHaveBeenCalled();
  });
});

describe("AccountDeletionService.deleteUnderageAccount", () => {
  const NOW = new Date("2026-06-14T12:00:00.000Z");
  const DAY_MS = 24 * 60 * 60 * 1000;
  const UNDERAGE = { birthDate: "2010-06-15" };
  const account = (ageMs = 0, birthDate: Date | null = null) => ({
    id: 1,
    uuid: USER,
    email: EMAIL,
    birthDate,
    createdAt: new Date(NOW.getTime() - ageMs),
  });

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    prisma.user.findUnique.mockResolvedValue(account(DAY_MS - 1));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const expectRefused = async (birthDate = UNDERAGE.birthDate) => {
    const deletion = service.deleteUnderageAccount(USER, { birthDate });

    await expect(deletion).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deletion).rejects.toMatchObject({
      code: API_ERROR_CODES.ACCOUNT_DELETION_CODE_REQUIRED,
      message: expect.not.stringMatching(/\d/) as string,
    });
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(mockEmailAdd).not.toHaveBeenCalled();
  };

  it("deletes like deleteAccount, without a code or logging the date", async () => {
    await service.deleteUnderageAccount(USER, UNDERAGE);

    expect(emailCodeService.verifyCode).not.toHaveBeenCalled();
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(mockAdd.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.delete.mock.invocationCallOrder[0],
    );
    expect(mockEmailAdd).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockLogger.info.mock.calls)).not.toContain(
      UNDERAGE.birthDate,
    );
  });

  it.for([
    ["an account that is exactly 24 hours old", account(DAY_MS)],
    ["a saved birth date", account(0, new Date("2000-01-01"))],
  ] as const)("refuses %s without queueing a job", async ([_label, user]) => {
    prisma.user.findUnique.mockResolvedValue(user);

    await expectRefused();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it("refuses a date that is old enough", async () => {
    await expectRefused("2010-06-14");
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it("checks again under the lock", async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce(account())
      .mockResolvedValueOnce(account())
      .mockResolvedValue(account(0, new Date("2000-01-01")));

    await expectRefused();
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.findUnique.mock.invocationCallOrder[2],
    );
  });
});

describe("AccountDeletionService.deleteUserFiles", () => {
  const sentCommands = () =>
    mockSend.mock.calls.map((call) => call[0] as unknown);

  it("deletes every page of files under the user's prefix", async () => {
    mockSend
      .mockResolvedValueOnce({
        Contents: [{ Key: `${PREFIX}1.jpg` }, { Key: `${PREFIX}2.jpg` }],
        NextContinuationToken: "next",
      })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [{ Key: `${PREFIX}3.jpg` }] })
      .mockResolvedValueOnce({});

    await expect(service.deleteUserFiles(USER)).resolves.toBe(3);

    const commands = sentCommands();
    const lists = commands.filter((c) => c instanceof ListObjectsV2Command);
    expect(lists.map((c) => c.input)).toEqual([
      expect.objectContaining({ Prefix: PREFIX, ContinuationToken: undefined }),
      expect.objectContaining({ Prefix: PREFIX, ContinuationToken: "next" }),
    ]);
    const deletes = commands.filter((c) => c instanceof DeleteObjectsCommand);
    expect(deletes.map((c) => c.input.Delete?.Objects)).toEqual([
      [{ Key: `${PREFIX}1.jpg` }, { Key: `${PREFIX}2.jpg` }],
      [{ Key: `${PREFIX}3.jpg` }],
    ]);
  });

  it("sends no delete when there are no files", async () => {
    mockSend.mockResolvedValueOnce({});

    await expect(service.deleteUserFiles(USER)).resolves.toBe(0);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it("throws when R2 reports a file it could not delete", async () => {
    mockSend
      .mockResolvedValueOnce({ Contents: [{ Key: `${PREFIX}1.jpg` }] })
      .mockResolvedValueOnce({ Errors: [{ Code: "InternalError" }] });

    await expect(service.deleteUserFiles(USER)).rejects.toThrow(
      "InternalError",
    );
  });

  it("lets an R2 failure through", async () => {
    mockSend.mockRejectedValueOnce(new Error("R2 down"));

    await expect(service.deleteUserFiles(USER)).rejects.toThrow("R2 down");
  });
});
