import {
  passwordResetConfirmationRateLimiter,
  passwordResetRepeatMarker,
  passwordResetRequestPerEmailRateLimiter,
  passwordResetRequestRateLimiter,
  passwordResetWrongCodeRateLimiter,
} from "../../../src/middlewares/rateLimiters";
import requireEmailQueue from "../../../src/middlewares/requireEmailQueue";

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

  it("mark repeats only after the limits and the queue check pass", () => {
    const { handlers } = routes.find(
      ({ name }) => name === "POST /auth/password-reset/",
    )!;

    expect(handlers.slice(2, 5)).toEqual([
      passwordResetRequestPerEmailRateLimiter,
      requireEmailQueue,
      passwordResetRepeatMarker,
    ]);
  });

  it("count per email once the body is validated", () => {
    const limiterIndexIn = (name: string, limiter: unknown) =>
      routes
        .find((route) => route.name === name)
        ?.handlers.findIndex((handler) => handler === limiter);

    expect(
      limiterIndexIn(
        "POST /auth/password-reset/",
        passwordResetRequestPerEmailRateLimiter,
      ),
    ).toBe(2);
    expect(
      limiterIndexIn(
        "POST /auth/password-reset/confirm",
        passwordResetWrongCodeRateLimiter,
      ),
    ).toBe(2);
  });
});
