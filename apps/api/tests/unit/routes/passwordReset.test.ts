import {
  passwordResetConfirmationRateLimiter,
  passwordResetRequestRateLimiter,
} from "../../../src/middlewares/rateLimiters";

import {
  loadRoutes,
  ROUTE_LOAD_TIMEOUT_MS,
  type MountedRoute,
} from "../helpers/mountedRoutes";

vi.mock("../../../src/lib/redis", () => ({
  redisConnection: {},
  createRedisConnection: vi.fn(),
}));
vi.mock("../../../src/lib/queues", () => ({}));
vi.mock("../../../src/lib/progressBus", () => ({}));

describe("password reset routes", () => {
  let routes: MountedRoute[];

  beforeAll(async () => {
    routes = await loadRoutes();
  }, ROUTE_LOAD_TIMEOUT_MS);

  it("count every request before doing anything else", () => {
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
