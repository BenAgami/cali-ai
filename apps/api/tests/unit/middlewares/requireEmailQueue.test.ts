import { StatusCodes } from "http-status-codes";

import requireEmailQueue from "../../../src/middlewares/requireEmailQueue";

import {
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../helpers/expressMocks";

const { redis } = vi.hoisted(() => ({ redis: { status: "ready" } }));

vi.mock("../../../src/lib/redis", () => ({ redisConnection: redis }));

describe("requireEmailQueue", () => {
  it("lets the request through while Redis is ready", () => {
    redis.status = "ready";
    const res = createMockResponse();
    const next = createMockNext();

    requireEmailQueue(createMockRequest(), res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith();
    expect(res.locals.isCodeSkipped).toBeUndefined();
  });

  it("refuses the request and marks it as uncounted otherwise", () => {
    redis.status = "reconnecting";
    const res = createMockResponse();
    const next = createMockNext();

    expect(() => requireEmailQueue(createMockRequest(), res, next)).toThrow(
      expect.objectContaining({ status: StatusCodes.SERVICE_UNAVAILABLE }),
    );

    expect(next).not.toHaveBeenCalled();
    expect(res.locals.isCodeSkipped).toBe(true);
  });
});
