import { Router } from "express";

import {
  authenticateAllowingUnverified,
  authenticateToken,
} from "../../../src/middlewares/auth";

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
];

type MountedRoute = { name: string; handlers: unknown[] };

/** Express doesn't keep mount paths, so they are recorded as routes load. */
const loadRoutes = async (): Promise<MountedRoute[]> => {
  const useSpy = vi.spyOn(
    Router.prototype as { use: (...args: unknown[]) => unknown },
    "use",
  );
  const { default: rootRouter } = await import("../../../src/routes");

  const mountPaths = new Map<unknown, string>();
  for (const [path, ...handlers] of useSpy.mock.calls) {
    if (typeof path !== "string") continue;
    for (const handler of handlers) mountPaths.set(handler, path);
  }
  useSpy.mockRestore();

  const collect = (router: Router, prefix: string): MountedRoute[] =>
    router.stack.flatMap((layer) => {
      const { route } = layer;
      if (route) {
        const handlers = route.stack.map(({ handle }) => handle);
        const methods = new Set(route.stack.map(({ method }) => method));
        return [...methods].map((method) => ({
          name: `${method.toUpperCase()} ${prefix}${route.path}`,
          handlers,
        }));
      }

      const child = layer.handle as unknown as Router;
      if (!Array.isArray(child.stack)) return [];
      const mountPath = mountPaths.get(child);
      if (mountPath === undefined) throw new Error("Unknown mount path");
      return collect(child, `${prefix}${mountPath}`);
    });

  return collect(rootRouter, "");
};

const namesUsing = (routes: MountedRoute[], middleware: unknown) =>
  routes
    .filter(({ handlers }) => handlers.includes(middleware))
    .map(({ name }) => name)
    .sort();

describe("routes open to unverified users", () => {
  it("are exactly the ones on the allowlist", async () => {
    const routes = await loadRoutes();

    expect(namesUsing(routes, authenticateAllowingUnverified)).toEqual(
      ALLOWED_WHILE_UNVERIFIED,
    );
    // Proves that the walk reaches the other routers too.
    expect(namesUsing(routes, authenticateToken)).toEqual(
      expect.arrayContaining(["GET /workout-plans/", "PATCH /users/me"]),
    );
  });
});
