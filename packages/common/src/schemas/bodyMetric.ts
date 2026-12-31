import { z } from "zod";

import { HEIGHT_CM_LIMITS, WEIGHT_KG_LIMITS } from "../constants/bodyMetrics";

export const bodyMetricInputSchema = z
  .object({
    heightCm: z
      .number()
      .min(HEIGHT_CM_LIMITS.min)
      .max(HEIGHT_CM_LIMITS.max)
      .optional(),
    weightKg: z
      .number()
      .min(WEIGHT_KG_LIMITS.min)
      .max(WEIGHT_KG_LIMITS.max)
      .optional(),
  })
  .refine(
    ({ heightCm, weightKg }) =>
      heightCm !== undefined || weightKg !== undefined,
    { message: "Height or weight is required" },
  );
export type BodyMetricInput = z.infer<typeof bodyMetricInputSchema>;

export const bodyMetricSchema = z.object({
  heightCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  createdAt: z.string(),
});
export type BodyMetric = z.infer<typeof bodyMetricSchema>;

type HeightAndWeight = Pick<BodyMetric, "heightCm" | "weightKg">;

export const hasHeightAndWeight = <T extends HeightAndWeight>(
  bodyMetric: T | null,
): bodyMetric is T & { heightCm: number; weightKg: number } =>
  bodyMetric !== null &&
  bodyMetric.heightCm !== null &&
  bodyMetric.weightKg !== null;

export const saveBodyMetricResponseSchema = z.object({
  bodyMetric: bodyMetricSchema,
  created: z.boolean(),
});

export type SaveBodyMetricResponse = z.infer<
  typeof saveBodyMetricResponseSchema
>;
