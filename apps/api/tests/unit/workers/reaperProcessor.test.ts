import { createFakeJob } from "../helpers/bullmqJob";

const mockState = vi.hoisted(() => ({
  reapStuck: vi.fn(),
  deleteAbandonedPending: vi.fn(),
}));
const mockChild = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));
const mockLogger = vi.hoisted(() => ({ child: vi.fn() }));

vi.mock("../../../src/services/analysisStateService", () => ({
  default: mockState,
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));

import { processReapJob } from "../../../src/workers/reaperProcessor";

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  mockLogger.child.mockReturnValue(mockChild);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("processReapJob", () => {
  it("reaps with the current time and the child logger, warning on hits", async () => {
    mockState.reapStuck.mockResolvedValue([4, 5]);
    mockState.deleteAbandonedPending.mockResolvedValue(0);

    const result = await processReapJob(createFakeJob({ id: "r1", data: {} }));

    expect(mockLogger.child).toHaveBeenCalledWith({ jobId: "r1" });
    expect(mockState.reapStuck).toHaveBeenCalledWith(
      new Date("2026-01-01T00:00:00Z"),
      mockChild,
    );
    expect(result).toEqual({ reaped: 2, deletedPending: 0 });
    expect(mockChild.warn).toHaveBeenCalledWith(
      { recordedSetIds: [4, 5] },
      expect.any(String),
    );
  });

  it("deletes abandoned pending sets at the same time, logging the count", async () => {
    mockState.reapStuck.mockResolvedValue([]);
    mockState.deleteAbandonedPending.mockResolvedValue(3);

    const result = await processReapJob(createFakeJob({ id: "r3", data: {} }));

    expect(mockState.deleteAbandonedPending).toHaveBeenCalledWith(
      new Date("2026-01-01T00:00:00Z"),
    );
    expect(result).toEqual({ reaped: 0, deletedPending: 3 });
    expect(mockChild.info).toHaveBeenCalledWith(
      { count: 3 },
      expect.any(String),
    );
  });

  it("stays quiet when nothing is stuck or abandoned", async () => {
    mockState.reapStuck.mockResolvedValue([]);
    mockState.deleteAbandonedPending.mockResolvedValue(0);

    const result = await processReapJob(createFakeJob({ id: "r2", data: {} }));

    expect(result).toEqual({ reaped: 0, deletedPending: 0 });
    expect(mockChild.warn).not.toHaveBeenCalled();
    expect(mockChild.info).not.toHaveBeenCalled();
  });
});
