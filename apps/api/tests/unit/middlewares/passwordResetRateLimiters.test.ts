import { EventEmitter } from "node:events";

import type { RequestHandler } from "express";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";

import {
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../helpers/expressMocks";

vi.mock("../../../src/config/env", () => ({
  env: { runtimeEnv: "production" },
}));

const HOUR_MS = 60 * 60 * 1000;

let perEmailLimiter: RequestHandler;
let wrongCodeLimiter: RequestHandler;

/** Sends a request through the limiter and reports whether it was let through. */
const send = async (
  limiter: RequestHandler,
  {
    ip = "203.0.113.1",
    email = "user@example.com",
    errorCode,
  }: { ip?: string; email?: string; errorCode?: string } = {},
): Promise<boolean> => {
  const req = createMockRequest({
    ip,
    body: { email },
    app: { get: () => false } as never,
  });
  const res = Object.assign(new EventEmitter(), createMockResponse(), {
    setHeader: vi.fn(),
    locals: { errorCode },
  });
  const next = createMockNext();

  await limiter(req, res as never, next);
  res.emit("finish");
  await vi.advanceTimersByTimeAsync(0);

  const isAllowed = next.mock.calls.length === 1;
  if (!isAllowed) {
    expect(res.status).toHaveBeenCalledWith(StatusCodes.TOO_MANY_REQUESTS);
  }
  return isAllowed;
};

const sendTimes = async (
  count: number,
  ...args: Parameters<typeof send>
): Promise<boolean[]> => {
  const results: boolean[] = [];
  for (let i = 0; i < count; i++) results.push(await send(...args));
  return results;
};

const FOUR_ALLOWED = [true, true, true, true];

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  ({
    passwordResetRequestPerEmailRateLimiter: perEmailLimiter,
    passwordResetWrongCodeRateLimiter: wrongCodeLimiter,
  } = await import("../../../src/middlewares/rateLimiters"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("passwordResetRequestPerEmailRateLimiter", () => {
  it("allows four requests a day for one IP and email", async () => {
    expect(await sendTimes(5, perEmailLimiter)).toEqual([
      ...FOUR_ALLOWED,
      false,
    ]);

    await vi.advanceTimersByTimeAsync(23 * HOUR_MS);
    expect(await send(perEmailLimiter)).toBe(false);
    await vi.advanceTimersByTimeAsync(HOUR_MS);
    expect(await send(perEmailLimiter)).toBe(true);
  });

  it("counts the same email in another case, but not another email or IP", async () => {
    await sendTimes(4, perEmailLimiter);

    expect(await send(perEmailLimiter, { email: "USER@example.com" })).toBe(
      false,
    );
    expect(await send(perEmailLimiter, { email: "other@example.com" })).toBe(
      true,
    );
    expect(await send(perEmailLimiter, { ip: "203.0.113.2" })).toBe(true);
  });
});

describe("passwordResetWrongCodeRateLimiter", () => {
  it("blocks after four wrong codes", async () => {
    const wrong = { errorCode: API_ERROR_CODES.INVALID_EMAIL_CODE };

    expect(await sendTimes(4, wrongCodeLimiter, wrong)).toEqual(FOUR_ALLOWED);

    expect(await send(wrongCodeLimiter)).toBe(false);
    expect(await send(wrongCodeLimiter, { ip: "203.0.113.2" })).toBe(true);
  });

  it.for([undefined, API_ERROR_CODES.PASSWORD_UNCHANGED, "INTERNAL_ERROR"])(
    "doesn't count a response with the error code %s",
    async (errorCode) => {
      const results = await sendTimes(6, wrongCodeLimiter, { errorCode });

      expect(results).not.toContain(false);
    },
  );
});
