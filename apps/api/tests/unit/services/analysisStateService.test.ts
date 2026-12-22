import { getPrismaClient, ProcessingStatus } from "@repo/db";

import { API_ERROR_CODES } from "@repo/common";

import { env } from "../../../src/config/env";
import {
  ConflictError,
  NotFoundError,
  TooManyRequestsError,
} from "../../../src/errors";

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

vi.mock("../../../src/lib/progressBus", () => ({
  publishAnalysisEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../src/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const { AnalysisStateService } =
  await import("../../../src/services/analysisStateService");
const { publishAnalysisEvent } = await import("../../../src/lib/progressBus");
const { logger } = await import("../../../src/lib/logger");

const NOW = new Date("2026-10-22T12:00:00Z");
const JOB = "job-1";
const USER_ID = 42;

const capture = {
  keypoints: new Uint8Array([1, 2, 3]),
  keypointsFormat: "gzip-json-v1",
  poseModelName: "movenet-lightning",
  poseModelVersion: "4",
  fps: 15,
  frameCount: 60,
  durationSec: 4,
  cameraView: null,
  deviceModel: null,
  appVersion: null,
};

const snapshot = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  processingStatus: ProcessingStatus.PROCESSING,
  analysisStage: "QUEUED",
  analysisStageProgress: null,
  failureReason: null,
  bullmqJobId: JOB,
  ...overrides,
});

const RUN_RESET = {
  processingStatus: ProcessingStatus.PROCESSING,
  analysisStage: "QUEUED",
  analysisStageProgress: null,
  processingStartedAt: NOW,
  processingFinishedAt: null,
  failureReason: null,
  bullmqJobId: JOB,
};

let prisma: PrismaMock;
let service: InstanceType<typeof AnalysisStateService>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.mocked(publishAnalysisEvent).mockResolvedValue(undefined);
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  service = new AnalysisStateService();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AnalysisStateService.findOwnedRecordedSet", () => {
  it("looks the recorded set up by id and owner", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: USER_ID });
    prisma.recordedSet.findFirst.mockResolvedValue(snapshot());

    await expect(service.findOwnedRecordedSet("uuid-1", 5)).resolves.toEqual({
      ...snapshot(),
      userId: USER_ID,
    });
    expect(prisma.recordedSet.findFirst).toHaveBeenCalledWith({
      where: { id: 5, userId: USER_ID },
      select: {
        id: true,
        processingStatus: true,
        analysisStage: true,
        analysisStageProgress: true,
        failureReason: true,
        bullmqJobId: true,
      },
    });
  });

  it("throws NotFoundError for a missing recorded set", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: USER_ID });
    prisma.recordedSet.findFirst.mockResolvedValue(null);

    await expect(service.findOwnedRecordedSet("uuid-1", 5)).rejects.toThrow(
      new NotFoundError("Recorded set not found"),
    );
  });
});

describe("AnalysisStateService.startRunWithCapture", () => {
  beforeEach(() => {
    prisma.poseCapture.count.mockResolvedValue(0);
  });

  it("locks the user before counting the last 24 hours of captures", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.poseCapture.create.mockResolvedValue({ id: 9 });
    prisma.recordedSet.findUnique.mockResolvedValue(snapshot());

    await service.startRunWithCapture(5, capture, JOB, USER_ID);

    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.poseCapture.count.mock.invocationCallOrder[0],
    );
    expect(prisma.poseCapture.count).toHaveBeenCalledWith({
      where: {
        recordedSet: { userId: USER_ID },
        createdAt: { gte: new Date("2026-10-21T12:00:00Z") },
      },
    });
  });

  it("rejects at the daily cap and writes and publishes nothing", async () => {
    prisma.poseCapture.count.mockResolvedValue(env.formAnalysis.dailyCap);

    const error: unknown = await service
      .startRunWithCapture(5, capture, JOB, USER_ID)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TooManyRequestsError);
    expect((error as TooManyRequestsError).code).toBe(
      API_ERROR_CODES.DAILY_ANALYSIS_LIMIT_REACHED,
    );
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
    expect(prisma.poseCapture.create).not.toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("guards on PENDING, then stores the capture and publishes QUEUED", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.poseCapture.create.mockResolvedValue({ id: 9 });
    prisma.recordedSet.findUnique.mockResolvedValue(snapshot());

    await expect(
      service.startRunWithCapture(5, capture, JOB, USER_ID),
    ).resolves.toEqual({ captureId: 9 });

    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: { id: 5, processingStatus: ProcessingStatus.PENDING },
      data: RUN_RESET,
    });
    expect(prisma.poseCapture.create).toHaveBeenCalledWith({
      data: { recordedSetId: 5, ...capture },
      select: { id: true },
    });
    expect(publishAnalysisEvent).toHaveBeenCalledWith(
      expect.objectContaining({ recordedSetId: 5, status: "QUEUED" }),
    );
  });

  it("throws ConflictError and does not create a capture when the PENDING guard matches nothing", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.startRunWithCapture(5, capture, JOB, USER_ID),
    ).rejects.toThrow(
      new ConflictError("Analysis already started for this recorded set"),
    );
    expect(prisma.poseCapture.create).not.toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("maps a unique violation on the capture to ConflictError", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.poseCapture.create.mockRejectedValue(prismaError("P2002"));

    await expect(
      service.startRunWithCapture(5, capture, JOB, USER_ID),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rethrows other capture errors untouched", async () => {
    const boom = new Error("boom");
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.poseCapture.create.mockRejectedValue(boom);

    await expect(
      service.startRunWithCapture(5, capture, JOB, USER_ID),
    ).rejects.toBe(boom);
  });
});

describe("AnalysisStateService.restartRun", () => {
  beforeEach(() => {
    prisma.poseCapture.findFirst.mockResolvedValue({ id: 9 });
    prisma.analysisRetry.count.mockResolvedValue(0);
  });

  it("requires a stored capture, read under the user lock", async () => {
    prisma.poseCapture.findFirst.mockResolvedValue(null);

    await expect(service.restartRun(5, JOB, USER_ID)).rejects.toThrow(
      new ConflictError("No stored capture to retry for this recorded set"),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.poseCapture.findFirst.mock.invocationCallOrder[0],
    );
    expect(prisma.poseCapture.findFirst).toHaveBeenCalledWith({
      where: { recordedSetId: 5, keypoints: { not: null } },
      select: { id: true },
    });
    expect(prisma.analysisRetry.count).not.toHaveBeenCalled();
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("locks the user before counting the last 24 hours of retries", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(snapshot());

    await service.restartRun(5, JOB, USER_ID);

    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.analysisRetry.count.mock.invocationCallOrder[0],
    );
    expect(prisma.analysisRetry.count).toHaveBeenCalledWith({
      where: {
        recordedSet: { userId: USER_ID },
        createdAt: { gte: new Date("2026-10-21T12:00:00Z") },
      },
    });
  });

  it("rejects at the retry cap and writes and publishes nothing", async () => {
    prisma.analysisRetry.count.mockResolvedValue(
      env.formAnalysis.dailyRetryCap,
    );

    const error: unknown = await service
      .restartRun(5, JOB, USER_ID)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TooManyRequestsError);
    expect((error as TooManyRequestsError).code).toBe(
      API_ERROR_CODES.DAILY_RETRY_LIMIT_REACHED,
    );
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
    expect(prisma.analysisRetry.create).not.toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("rejects when the recorded set is not FAILED and records no retry", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.restartRun(5, JOB, USER_ID)).rejects.toThrow(
      new ConflictError("Only failed analyses can be retried"),
    );
    expect(prisma.analysisRetry.create).not.toHaveBeenCalled();
  });

  it("resets the run from FAILED, records the retry and publishes", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(snapshot());

    await expect(service.restartRun(5, JOB, USER_ID)).resolves.toEqual({
      captureId: 9,
    });
    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: { id: 5, processingStatus: ProcessingStatus.FAILED },
      data: RUN_RESET,
    });
    expect(prisma.analysisRetry.create).toHaveBeenCalledWith({
      data: { recordedSetId: 5 },
    });
    expect(
      prisma.recordedSet.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(prisma.analysisRetry.create.mock.invocationCallOrder[0]);
    expect(publishAnalysisEvent).toHaveBeenCalledTimes(1);
  });
});

describe("AnalysisStateService.advanceStage", () => {
  it("returns false for a stale job or non-PROCESSING recorded set", async () => {
    prisma.recordedSet.findFirst.mockResolvedValue(null);

    await expect(
      service.advanceStage(5, "old", "ANALYZING_REPS"),
    ).resolves.toBe(false);
    expect(prisma.recordedSet.findFirst).toHaveBeenCalledWith({
      where: {
        id: 5,
        processingStatus: ProcessingStatus.PROCESSING,
        bullmqJobId: "old",
      },
      select: { analysisStage: true, analysisStageProgress: true },
    });
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
  });

  it("never moves progress backwards", async () => {
    prisma.recordedSet.findFirst.mockResolvedValue({
      analysisStage: "WRITING_FEEDBACK",
      analysisStageProgress: null,
    });

    await expect(
      service.advanceStage(5, JOB, "ANALYZING_REPS", 0.9),
    ).resolves.toBe(false);
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
  });

  it("writes the stage under the job guard and publishes", async () => {
    prisma.recordedSet.findFirst.mockResolvedValue({
      analysisStage: "QUEUED",
      analysisStageProgress: null,
    });
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(
      snapshot({ analysisStage: "ANALYZING_REPS", analysisStageProgress: 0.5 }),
    );

    await expect(
      service.advanceStage(5, JOB, "ANALYZING_REPS", 0.5),
    ).resolves.toBe(true);
    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: {
        id: 5,
        processingStatus: ProcessingStatus.PROCESSING,
        bullmqJobId: JOB,
      },
      data: { analysisStage: "ANALYZING_REPS", analysisStageProgress: 0.5 },
    });
    expect(publishAnalysisEvent).toHaveBeenCalledTimes(1);
  });

  it("stores null sub-progress when none is given", async () => {
    prisma.recordedSet.findFirst.mockResolvedValue({
      analysisStage: "QUEUED",
      analysisStageProgress: null,
    });
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.advanceStage(5, JOB, "WRITING_FEEDBACK"),
    ).resolves.toBe(false);
    expect(prisma.recordedSet.updateMany.mock.calls[0][0].data).toEqual({
      analysisStage: "WRITING_FEEDBACK",
      analysisStageProgress: null,
    });
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });
});

describe("AnalysisStateService.completeRunWithResult", () => {
  it("completes under the job guard, writes after the guard, then publishes", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(
      snapshot({ processingStatus: ProcessingStatus.COMPLETED }),
    );
    const write = vi.fn().mockResolvedValue(undefined);

    await expect(service.completeRunWithResult(5, JOB, write)).resolves.toBe(
      true,
    );

    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: {
        id: 5,
        processingStatus: ProcessingStatus.PROCESSING,
        bullmqJobId: JOB,
      },
      data: {
        processingStatus: ProcessingStatus.COMPLETED,
        analysisStage: "COMPLETED",
        analysisStageProgress: null,
        processingFinishedAt: NOW,
        failureReason: null,
      },
    });
    expect(write).toHaveBeenCalledWith(prisma);
    expect(
      prisma.recordedSet.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(write.mock.invocationCallOrder[0]);
    expect(publishAnalysisEvent).toHaveBeenCalledWith(
      expect.objectContaining({ status: "COMPLETED", progress_percent: 100 }),
    );
  });

  it("discards a late write without writing or publishing", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 0 });
    const write = vi.fn();

    await expect(service.completeRunWithResult(5, JOB, write)).resolves.toBe(
      false,
    );
    expect(write).not.toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("rethrows a failing write and does not publish", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    const boom = new Error("write failed");

    await expect(
      service.completeRunWithResult(5, JOB, () => Promise.reject(boom)),
    ).rejects.toBe(boom);
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });
});

describe("AnalysisStateService.failRun", () => {
  it("fails under the job guard without touching analysisStage", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(
      snapshot({
        processingStatus: ProcessingStatus.FAILED,
        failureReason: "ANALYSIS_ERROR",
      }),
    );

    await expect(service.failRun(5, JOB, "ANALYSIS_ERROR")).resolves.toBe(true);
    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: {
        id: 5,
        processingStatus: ProcessingStatus.PROCESSING,
        bullmqJobId: JOB,
      },
      data: {
        processingStatus: ProcessingStatus.FAILED,
        processingFinishedAt: NOW,
        failureReason: "ANALYSIS_ERROR",
      },
    });
    expect(publishAnalysisEvent).toHaveBeenCalledWith(
      expect.objectContaining({ status: "FAILED" }),
    );
  });

  it("returns false when nothing matched", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.failRun(5, JOB, "TIMEOUT")).resolves.toBe(false);
  });
});

describe("AnalysisStateService.reapStuck", () => {
  const CUTOFF = new Date("2026-10-22T11:57:30Z");

  it("does nothing when no run is stuck", async () => {
    prisma.recordedSet.findMany.mockResolvedValue([]);

    await expect(service.reapStuck(NOW)).resolves.toEqual([]);
    expect(prisma.recordedSet.findMany).toHaveBeenCalledWith({
      where: {
        processingStatus: ProcessingStatus.PROCESSING,
        processingStartedAt: { lt: CUTOFF },
      },
      select: { id: true },
    });
    expect(prisma.recordedSet.updateMany).not.toHaveBeenCalled();
  });

  it("fails stuck runs with TIMEOUT and returns the ids actually failed", async () => {
    prisma.recordedSet.findMany.mockResolvedValue([{ id: 5 }, { id: 6 }]);
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique
      .mockResolvedValueOnce(
        snapshot({
          id: 5,
          processingStatus: ProcessingStatus.FAILED,
          failureReason: "TIMEOUT",
        }),
      )
      .mockResolvedValueOnce(snapshot({ id: 6 }));

    await expect(service.reapStuck(NOW)).resolves.toEqual([5]);
    expect(prisma.recordedSet.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: [5, 6] },
        processingStatus: ProcessingStatus.PROCESSING,
        processingStartedAt: { lt: CUTOFF },
      },
      data: {
        processingStatus: ProcessingStatus.FAILED,
        failureReason: "TIMEOUT",
        processingFinishedAt: NOW,
      },
    });
    expect(publishAnalysisEvent).toHaveBeenCalledTimes(1);
  });
});

describe("AnalysisStateService.deleteAbandonedPending", () => {
  it("deletes PENDING sets with no capture created before the pending timeout", async () => {
    prisma.recordedSet.deleteMany.mockResolvedValue({ count: 3 });

    await expect(service.deleteAbandonedPending(NOW)).resolves.toBe(3);
    expect(prisma.recordedSet.deleteMany).toHaveBeenCalledWith({
      where: {
        processingStatus: ProcessingStatus.PENDING,
        createdAt: { lt: new Date("2026-10-22T11:00:00Z") },
        poseCapture: { is: null },
      },
    });
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });

  it("measures the cutoff from the current time by default", async () => {
    vi.setSystemTime(new Date("2026-10-22T13:00:00Z"));
    prisma.recordedSet.deleteMany.mockResolvedValue({ count: 0 });

    await expect(service.deleteAbandonedPending()).resolves.toBe(0);
    expect(prisma.recordedSet.deleteMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        createdAt: {
          lt: new Date(
            Date.parse("2026-10-22T13:00:00Z") - env.analysis.pendingTimeoutMs,
          ),
        },
      }) as unknown,
    });
  });
});

describe("AnalysisStateService reads", () => {
  it("getCaptureForJob selects by capture and recorded set", async () => {
    prisma.poseCapture.findFirst.mockResolvedValue({ id: 9 });

    await service.getCaptureForJob(5, 9);

    expect(prisma.poseCapture.findFirst).toHaveBeenCalledWith({
      where: { id: 9, recordedSetId: 5 },
      select: { id: true, keypoints: true, keypointsFormat: true },
    });
  });

  it("getAnalysisJobContext flattens the job context, or null when missing", async () => {
    const performedAt = new Date("2026-11-20T10:00:00Z");
    prisma.recordedSet.findUnique.mockResolvedValueOnce({
      userId: 3,
      exerciseId: 2,
      performedAt,
      exercise: { code: "push_up" },
      user: { experienceLevel: "BEGINNER" },
    });
    await expect(service.getAnalysisJobContext(5)).resolves.toEqual({
      userId: 3,
      exerciseId: 2,
      exerciseCode: "push_up",
      performedAt,
      experienceLevel: "BEGINNER",
    });
    expect(prisma.recordedSet.findUnique).toHaveBeenCalledWith({
      where: { id: 5 },
      select: {
        userId: true,
        exerciseId: true,
        performedAt: true,
        exercise: { select: { code: true } },
        user: { select: { experienceLevel: true } },
      },
    });

    prisma.recordedSet.findUnique.mockResolvedValueOnce(null);
    await expect(service.getAnalysisJobContext(5)).resolves.toBeNull();
  });

  it("getStatusEvent derives the event, or null for a missing recorded set", async () => {
    prisma.recordedSet.findUnique.mockResolvedValueOnce(
      snapshot({ analysisStage: "WRITING_FEEDBACK" }),
    );
    await expect(service.getStatusEvent(5)).resolves.toMatchObject({
      recordedSetId: 5,
      status: "PROCESSING",
      progress_percent: 60,
    });

    prisma.recordedSet.findUnique.mockResolvedValueOnce(null);
    await expect(service.getStatusEvent(5)).resolves.toBeNull();
  });
});

describe("AnalysisStateService publishing", () => {
  it("logs a rejected publish as a warning and still succeeds", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(
      snapshot({ processingStatus: ProcessingStatus.COMPLETED }),
    );
    vi.mocked(publishAnalysisEvent).mockRejectedValue(new Error("redis down"));

    await expect(
      service.completeRunWithResult(5, JOB, async () => {}),
    ).resolves.toBe(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ recordedSetId: 5 }),
      "Failed to publish analysis status event",
    );
  });

  it("does not block on a publish that never settles", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockResolvedValue(
      snapshot({ processingStatus: ProcessingStatus.COMPLETED }),
    );
    vi.mocked(publishAnalysisEvent).mockReturnValue(new Promise(() => {}));

    await expect(
      service.completeRunWithResult(5, JOB, async () => {}),
    ).resolves.toBe(true);
  });

  it("logs a failing snapshot read and still succeeds", async () => {
    prisma.recordedSet.updateMany.mockResolvedValue({ count: 1 });
    prisma.recordedSet.findUnique.mockRejectedValue(new Error("db"));

    await expect(
      service.completeRunWithResult(5, JOB, async () => {}),
    ).resolves.toBe(true);
    expect(logger.warn).toHaveBeenCalled();
    expect(publishAnalysisEvent).not.toHaveBeenCalled();
  });
});
