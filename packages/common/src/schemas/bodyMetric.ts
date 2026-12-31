import { z } from "zod";

export const bodyMetricInputSchema = z
  .object({
    heightCm: z.number().min(100).max(250).optional(),
    weightKg: z.number().min(30).max(300).optional(),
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
