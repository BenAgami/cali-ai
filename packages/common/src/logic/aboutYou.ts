import type { BodyMetricValues } from "./bodyMetrics";

export type AboutYouStep = "SEX" | "BIRTH_DATE" | "HEIGHT" | "WEIGHT";

/**
 * What to ask someone without a birth date. A height or weight that is already
 * saved isn't asked again.
 */
export const getAboutYouSteps = (
  bodyMetric: BodyMetricValues | null,
): AboutYouStep[] => {
  const steps: AboutYouStep[] = ["SEX", "BIRTH_DATE"];
  if (bodyMetric === null || bodyMetric.heightCm === null) steps.push("HEIGHT");
  if (bodyMetric === null || bodyMetric.weightKg === null) steps.push("WEIGHT");
  return steps;
};
