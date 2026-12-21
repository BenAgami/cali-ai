import { UnrecoverableError } from "bullmq";

import type { EmailJobData } from "../../../src/lib/queues";

import { createFakeJob } from "../helpers/bullmqJob";

const mockSend = vi.hoisted(() => vi.fn());
const mockIsCodeActive = vi.hoisted(() => vi.fn());
const mockDiscardUnsentCode = vi.hoisted(() => vi.fn());
const mockChild = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));
const mockLogger = vi.hoisted(() => ({ child: vi.fn() }));

vi.mock("../../../src/lib/email", async () => ({
  ...(await import("../../../src/lib/email/types")),
  getEmailTransport: () => ({ send: mockSend }),
}));
vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));
vi.mock("../../../src/services/emailCodeService", () => ({
  default: {
    isCodeActive: mockIsCodeActive,
    discardUnsentCode: mockDiscardUnsentCode,
  },
}));

import { EmailSendError } from "../../../src/lib/email/types";
import {
  onEmailJobFailed,
  processEmailJob,
} from "../../../src/workers/emailProcessor";

const CODE = "012345";

const makeJob = (attemptsMade = 0) =>
  createFakeJob<EmailJobData>({
    id: "email-1",
    data: {
      to: "user@example.com",
      codeId: 1,
      template: "verification-code",
      variables: { code: CODE, expiresInMinutes: 10 },
    },
    attemptsMade,
    attempts: 3,
  });

const expectCodeNeverLogged = () => {
  const calls = [mockLogger.child, ...Object.values(mockChild)].flatMap(
    (mock) => mock.mock.calls,
  );
  expect(JSON.stringify(calls)).not.toContain(CODE);
};

beforeEach(() => {
  vi.resetAllMocks();
  mockLogger.child.mockReturnValue(mockChild);
  mockIsCodeActive.mockResolvedValue(true);
});

describe("processEmailJob", () => {
  it("sends the rendered email with the job ID as the idempotency key", async () => {
    await processEmailJob(makeJob());

    expect(mockSend).toHaveBeenCalledWith(
      {
        to: "user@example.com",
        subject: "Verify your email",
        text: expect.stringContaining(CODE) as string,
        html: expect.stringContaining(CODE) as string,
      },
      { idempotencyKey: "email-1" },
    );
    expect(mockChild.info).toHaveBeenCalled();
    expectCodeNeverLogged();
  });

  it("skips an email whose code is no longer active", async () => {
    mockIsCodeActive.mockResolvedValue(false);

    await processEmailJob(makeJob());

    expect(mockIsCodeActive).toHaveBeenCalledWith(1);
    expect(mockSend).not.toHaveBeenCalled();
    expectCodeNeverLogged();
  });

  it("sends a notice without checking for a code", async () => {
    await processEmailJob(
      createFakeJob<EmailJobData>({
        id: "email-2",
        data: {
          to: "user@example.com",
          template: "password-changed",
          variables: {},
        },
        attemptsMade: 0,
        attempts: 3,
      }),
    );

    expect(mockIsCodeActive).not.toHaveBeenCalled();
    expect(mockSend).toHaveBeenCalled();
  });

  it("rethrows a retryable failure, so the queue retries it", async () => {
    const error = new EmailSendError("rate limited", true);
    mockSend.mockRejectedValue(error);

    await expect(processEmailJob(makeJob())).rejects.toBe(error);
  });

  it("stops retrying on a permanent failure", async () => {
    mockSend.mockRejectedValue(new EmailSendError("quota exceeded", false));

    const attempt = processEmailJob(makeJob());

    await expect(attempt).rejects.toBeInstanceOf(UnrecoverableError);
    await expect(attempt).rejects.toThrow("quota exceeded");
  });
});

describe("onEmailJobFailed", () => {
  it("only warns and keeps the code while attempts remain", async () => {
    await onEmailJobFailed(
      makeJob(1),
      new EmailSendError("rate limited", true),
    );

    expect(mockChild.warn).toHaveBeenCalled();
    expect(mockChild.error).not.toHaveBeenCalled();
    expect(mockDiscardUnsentCode).not.toHaveBeenCalled();
  });

  it.for([
    ["a permanent failure on the first attempt", 1, new UnrecoverableError()],
    ["the last attempt", 3, new EmailSendError("rate limited", true)],
  ] as const)(
    "logs an error and discards the code after %s",
    async ([_label, attemptsMade, error]) => {
      await onEmailJobFailed(makeJob(attemptsMade), error);

      expect(mockChild.error).toHaveBeenCalledWith(
        { err: error },
        expect.any(String),
      );
      expect(mockChild.warn).not.toHaveBeenCalled();
      expect(mockDiscardUnsentCode).toHaveBeenCalledWith(1);
      expectCodeNeverLogged();
    },
  );

  it("has no code to discard for a notice", async () => {
    await onEmailJobFailed(
      createFakeJob<EmailJobData>({
        id: "email-2",
        data: {
          to: "user@example.com",
          template: "password-changed",
          variables: {},
        },
        attemptsMade: 3,
        attempts: 3,
      }),
      new EmailSendError("timeout", true),
    );

    expect(mockChild.error).toHaveBeenCalledTimes(1);
    expect(mockDiscardUnsentCode).not.toHaveBeenCalled();
  });

  it("ignores an undefined job", async () => {
    await onEmailJobFailed(undefined, new Error("x"));

    expect(mockLogger.child).not.toHaveBeenCalled();
  });
});
