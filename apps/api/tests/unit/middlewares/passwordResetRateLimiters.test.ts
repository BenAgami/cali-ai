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
  env: {
    runtimeEnv: "production",
    emailCode: { ttl: "10m", resendCooldown: "60s" },
  },
}));

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

let perIpLimiter: RequestHandler;
let repeatMarker: RequestHandler;
let perEmailLimiter: RequestHandler;
let wrongCodeLimiter: RequestHandler;

/** Sends a request through the limiter and reports whether it was let through. */
const send = async (
  limiter: RequestHandler,
  {
    ip = "203.0.113.1",
    email = "user@example.com",
    ...locals
  }: {
    ip?: string;
    email?: string;
    errorCode?: string;
    isCodeSkipped?: boolean;
  } = {},
): Promise<boolean> => {
  const req = createMockRequest({
    ip,
    body: { email },
    app: { get: () => false } as never,
  });
  const res = Object.assign(new EventEmitter(), createMockResponse(), {
    setHeader: vi.fn(),
    locals,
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
    passwordResetRequestRateLimiter: perIpLimiter,
    passwordResetRepeatMarker: repeatMarker,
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

describe("requests that can't have sent a code", () => {
  it("aren't counted by either request limiter", async () => {
    for (const limiter of [perIpLimiter, perEmailLimiter]) {
      const skipped = await sendTimes(10, limiter, { isCodeSkipped: true });

      expect(skipped).not.toContain(false);
      expect(await sendTimes(4, limiter)).toEqual(FOUR_ALLOWED);
    }
  });

  it("don't get past a limit that is used up", async () => {
    await sendTimes(4, perEmailLimiter);

    expect(await send(perEmailLimiter, { isCodeSkipped: true })).toBe(false);
  });
});

describe("passwordResetRepeatMarker", () => {
  const isMarked = async (email = "user@example.com", ip = "203.0.113.1") => {
    const req = createMockRequest({
      ip,
      body: { email },
      app: { get: () => false } as never,
    });
    const res = createMockResponse();
    const next = createMockNext();

    await repeatMarker(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith();
    return res.locals.isCodeSkipped === true;
  };

  it("marks repeats of one IP and email until the cooldown ends", async () => {
    expect(await isMarked()).toBe(false);
    expect(await isMarked("USER@example.com")).toBe(true);
    expect(await isMarked("other@example.com")).toBe(false);
    expect(await isMarked(undefined, "203.0.113.2")).toBe(false);

    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(await isMarked()).toBe(false);
  });
});

describe("passwordResetWrongCodeRateLimiter", () => {
  it("blocks after four wrong codes", async () => {
    const wrong = { errorCode: API_ERROR_CODES.INVALID_EMAIL_CODE };

    expect(await sendTimes(4, wrongCodeLimiter, wrong)).toEqual(FOUR_ALLOWED);

    expect(await send(wrongCodeLimiter)).toBe(false);
    expect(await send(wrongCodeLimiter, { ip: "203.0.113.2" })).toBe(true);
  });

  it("ends the block after a code's lifetime", async () => {
    await sendTimes(4, wrongCodeLimiter, {
      errorCode: API_ERROR_CODES.INVALID_EMAIL_CODE,
    });

    await vi.advanceTimersByTimeAsync(9 * MINUTE_MS);
    expect(await send(wrongCodeLimiter)).toBe(false);
    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(await send(wrongCodeLimiter)).toBe(true);
  });

  it.for([undefined, API_ERROR_CODES.PASSWORD_UNCHANGED, "INTERNAL_ERROR"])(
    "doesn't count a response with the error code %s",
    async (errorCode) => {
      const results = await sendTimes(6, wrongCodeLimiter, { errorCode });

      expect(results).not.toContain(false);
    },
  );
});
