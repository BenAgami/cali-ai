import { Router } from "express";
import { vi } from "vitest";

export type MountedRoute = { name: string; handlers: unknown[] };

/** Importing every route is slow while the full suite competes for the CPU. */
export const ROUTE_LOAD_TIMEOUT_MS = 30_000;

/** Express doesn't keep mount paths, so they are recorded as routes load. */
export const loadRoutes = async (): Promise<MountedRoute[]> => {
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
