import type { BodyMetric, BodyMetricInput } from "../schemas/bodyMetric";

export type BodyMetricValues = Pick<BodyMetric, "heightCm" | "weightKg">;

export type BodyMetricEdit =
  | { kind: "UNCHANGED" }
  | { kind: "REMOVED"; field: keyof BodyMetricValues }
  | { kind: "CHANGED"; changes: BodyMetricInput };

/**
 * Compares a form with the values it was filled from, not with the latest saved
 * ones, which may have changed on another device. Only the values the user
 * edited count, so saving never undoes a change made elsewhere.
 */
export const getBodyMetricEdit = (
  initial: BodyMetricValues | null,
  current: BodyMetricValues,
): BodyMetricEdit => {
  const changes: BodyMetricInput = {};
  for (const field of ["heightCm", "weightKg"] as const) {
    const value = current[field];
    if (value === (initial?.[field] ?? null)) continue;
    if (value === null) return { kind: "REMOVED", field };
    changes[field] = value;
  }
  return Object.keys(changes).length === 0
    ? { kind: "UNCHANGED" }
    : { kind: "CHANGED", changes };
};
