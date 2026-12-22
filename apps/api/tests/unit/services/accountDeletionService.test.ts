import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import { getPrismaClient } from "@repo/db";

import {
  ServiceUnavailableError,
  UnauthorizedError,
} from "../../../src/errors";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

const mockSend = vi.hoisted(() => vi.fn());
const mockCompare = vi.hoisted(() => vi.fn());
const mockAdd = vi.hoisted(() => vi.fn());

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));
vi.mock("bcrypt", () => ({ default: { compare: mockCompare } }));
vi.mock("../../../src/lib/r2", () => ({ r2Client: { send: mockSend } }));
vi.mock("../../../src/lib/queues", () => ({
  accountCleanupQueue: { add: mockAdd },
  ACCOUNT_CLEANUP_JOB_NAME: "delete-user-files",
}));
vi.mock("../../../src/lib/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

const { AccountDeletionService } =
  await import("../../../src/services/accountDeletionService");

const USER = "uuid-1";
const PREFIX = `avatars/${USER}/`;

let prisma: PrismaMock;
let service: InstanceType<typeof AccountDeletionService>;

const stubPasswordCheck = (isValid: boolean) =>
  mockCompare.mockResolvedValue(isValid);

beforeEach(() => {
  vi.resetAllMocks();
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  prisma.user.findUnique.mockResolvedValue({ passwordHash: "hash" });
  prisma.user.deleteMany.mockResolvedValue({ count: 1 });
  mockAdd.mockResolvedValue({});
  stubPasswordCheck(true);
  service = new AccountDeletionService();
});

describe("AccountDeletionService.deleteAccount", () => {
  it("queues the cleanup before deleting the user", async () => {
    await service.deleteAccount(USER, { password: "secret" });

    expect(mockAdd).toHaveBeenCalledWith(
      "delete-user-files",
      { userUuid: USER },
      { jobId: expect.stringMatching(/^account-cleanup-/) as string },
    );
    expect(prisma.user.deleteMany).toHaveBeenCalledWith({
      where: { uuid: USER },
    });
    expect(mockAdd.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.deleteMany.mock.invocationCallOrder[0],
    );
  });

  it("uses a new job ID for every request", async () => {
    await service.deleteAccount(USER, { password: "secret" });
    await service.deleteAccount(USER, { password: "secret" });

    const jobIds = mockAdd.mock.calls.map(
      (call) => (call[2] as { jobId: string }).jobId,
    );
    expect(new Set(jobIds).size).toBe(2);
  });

  it("rejects a wrong password with 403 and changes nothing", async () => {
    stubPasswordCheck(false);

    await expect(
      service.deleteAccount(USER, { password: "wrong" }),
    ).rejects.toMatchObject({
      status: StatusCodes.FORBIDDEN,
      code: API_ERROR_CODES.INCORRECT_PASSWORD,
    });
    expect(mockAdd).not.toHaveBeenCalled();
    expect(prisma.user.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects with 401 when the user is already gone", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.deleteAccount(USER, { password: "secret" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("deletes nothing when Redis rejects the job", async () => {
    mockAdd.mockRejectedValue(new Error("redis down"));

    await expect(
      service.deleteAccount(USER, { password: "secret" }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(prisma.user.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes nothing when Redis never answers", async () => {
    vi.useFakeTimers();
    mockAdd.mockReturnValue(new Promise(() => {}));

    const assertion = expect(
      service.deleteAccount(USER, { password: "secret" }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;
    vi.useRealTimers();

    expect(prisma.user.deleteMany).not.toHaveBeenCalled();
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
