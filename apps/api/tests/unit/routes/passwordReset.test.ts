import {
  passwordResetConfirmationRateLimiter,
  passwordResetRequestRateLimiter,
} from "../../../src/middlewares/rateLimiters";

import { loadRoutes } from "../helpers/mountedRoutes";

vi.mock("../../../src/lib/redis", () => ({
  redisConnection: {},
  createRedisConnection: vi.fn(),
}));
vi.mock("../../../src/lib/queues", () => ({}));
vi.mock("../../../src/lib/progressBus", () => ({}));

describe("password reset routes", () => {
  it("count every request before doing anything else", async () => {
    const routes = await loadRoutes();
    const firstHandlerOf = (name: string) =>
      routes.find((route) => route.name === name)?.handlers[0];

    expect(firstHandlerOf("POST /auth/password-reset/")).toBe(
      passwordResetRequestRateLimiter,
    );
    expect(firstHandlerOf("POST /auth/password-reset/confirm")).toBe(
      passwordResetConfirmationRateLimiter,
    );
  });
});
