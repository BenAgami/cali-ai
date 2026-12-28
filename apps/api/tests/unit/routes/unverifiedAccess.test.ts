import {
  authenticateAllowingUnverified,
  authenticateToken,
} from "../../../src/middlewares/auth";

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

/**
 * The only routes an unverified user may call. Adding one here gives access to
 * people who never proved that they own their email address.
 */
const ALLOWED_WHILE_UNVERIFIED = [
  "GET /users/me",
  "PATCH /auth/email-verification/email",
  "POST /auth/email-verification/",
  "POST /auth/email-verification/confirm",
  "POST /users/me/deletion",
  "POST /users/me/deletion/code",
];

const namesUsing = (routes: MountedRoute[], middleware: unknown) =>
  routes
    .filter(({ handlers }) => handlers.includes(middleware))
    .map(({ name }) => name)
    .sort();

describe("routes open to unverified users", () => {
  let routes: MountedRoute[];

  beforeAll(async () => {
    routes = await loadRoutes();
  }, ROUTE_LOAD_TIMEOUT_MS);

  it("are exactly the ones on the allowlist", () => {
    expect(namesUsing(routes, authenticateAllowingUnverified)).toEqual(
      ALLOWED_WHILE_UNVERIFIED,
    );
    // Proves that the walk reaches the other routers too.
    expect(namesUsing(routes, authenticateToken)).toEqual(
      expect.arrayContaining(["GET /workout-plans/", "PATCH /users/me"]),
    );
  });
});
