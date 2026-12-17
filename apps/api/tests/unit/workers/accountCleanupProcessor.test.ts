import { createFakeJob } from "../helpers/bullmqJob";

const mockUserService = vi.hoisted(() => ({ isExistingUser: vi.fn() }));
const mockDeletionService = vi.hoisted(() => ({ deleteUserFiles: vi.fn() }));
const mockChild = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));
const mockLogger = vi.hoisted(() => ({ child: vi.fn() }));

vi.mock("../../../src/services/userService", () => ({
  default: mockUserService,
}));
vi.mock("../../../src/services/accountDeletionService", () => ({
  default: mockDeletionService,
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

import {
  onAccountCleanupJobFailed,
  processAccountCleanupJob,
} from "../../../src/workers/accountCleanupProcessor";

const makeJob = (attemptsMade = 0) =>
  createFakeJob({
    id: "c1",
    data: { userUuid: "uuid-1" },
    attemptsMade,
    attempts: 3,
  });

beforeEach(() => {
  vi.resetAllMocks();
  mockLogger.child.mockReturnValue(mockChild);
});

describe("processAccountCleanupJob", () => {
  it("keeps the files when the user still exists", async () => {
    mockUserService.isExistingUser.mockResolvedValue(true);

    await processAccountCleanupJob(makeJob());

    expect(mockDeletionService.deleteUserFiles).not.toHaveBeenCalled();
  });

  it("deletes the files of a deleted user", async () => {
    mockUserService.isExistingUser.mockResolvedValue(false);
    mockDeletionService.deleteUserFiles.mockResolvedValue(2);

    await processAccountCleanupJob(makeJob());

    expect(mockDeletionService.deleteUserFiles).toHaveBeenCalledWith("uuid-1");
    expect(mockChild.info).toHaveBeenCalledWith(
      { count: 2 },
      expect.any(String),
    );
  });

  it("rejects when the file deletion fails, so the job is retried", async () => {
    mockUserService.isExistingUser.mockResolvedValue(false);
    mockDeletionService.deleteUserFiles.mockRejectedValue(new Error("R2 down"));

    await expect(processAccountCleanupJob(makeJob())).rejects.toThrow(
      "R2 down",
    );
  });
});

describe("onAccountCleanupJobFailed", () => {
  it("only warns while attempts remain", () => {
    onAccountCleanupJobFailed(makeJob(2), new Error("x"));

    expect(mockChild.warn).toHaveBeenCalled();
    expect(mockChild.error).not.toHaveBeenCalled();
  });

  it("logs an error after the last attempt", () => {
    const error = new Error("x");

    onAccountCleanupJobFailed(makeJob(3), error);

    expect(mockChild.error).toHaveBeenCalledWith(
      { err: error },
      expect.any(String),
    );
  });

  it("ignores an undefined job", () => {
    onAccountCleanupJobFailed(undefined, new Error("x"));

    expect(mockLogger.child).not.toHaveBeenCalled();
  });
});
