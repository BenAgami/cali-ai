import { createFakeJob } from "../helpers/bullmqJob";

const mockService = vi.hoisted(() => ({ deleteExpiredUnverified: vi.fn() }));
const mockChild = vi.hoisted(() => ({ info: vi.fn() }));
const mockLogger = vi.hoisted(() => ({ child: vi.fn() }));

vi.mock("../../../src/services/emailVerificationService", () => ({
  default: mockService,
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

import { processDeleteUnverifiedJob } from "../../../src/workers/unverifiedAccountProcessor";

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  mockLogger.child.mockReturnValue(mockChild);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("processDeleteUnverifiedJob", () => {
  it("deletes with the current time and logs the count", async () => {
    mockService.deleteExpiredUnverified.mockResolvedValue(3);

    const result = await processDeleteUnverifiedJob(
      createFakeJob({ id: "u1", data: {} }),
    );

    expect(mockLogger.child).toHaveBeenCalledWith({ jobId: "u1" });
    expect(mockService.deleteExpiredUnverified).toHaveBeenCalledWith(
      new Date("2026-01-01T00:00:00Z"),
    );
    expect(result).toEqual({ deleted: 3 });
    expect(mockChild.info).toHaveBeenCalledWith(
      { count: 3 },
      expect.any(String),
    );
  });

  it("stays quiet when nothing expired", async () => {
    mockService.deleteExpiredUnverified.mockResolvedValue(0);

    const result = await processDeleteUnverifiedJob(
      createFakeJob({ id: "u2", data: {} }),
    );

    expect(result).toEqual({ deleted: 0 });
    expect(mockChild.info).not.toHaveBeenCalled();
  });
});
