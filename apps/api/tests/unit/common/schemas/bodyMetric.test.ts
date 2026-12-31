import { bodyMetricInputSchema } from "@repo/common";

describe("bodyMetricInputSchema", () => {
  it.for([
    [{ heightCm: 180 }],
    [{ weightKg: 75 }],
    [{ heightCm: 100, weightKg: 30 }],
    [{ heightCm: 250, weightKg: 300 }],
  ])("accepts %j", ([body]) => {
    expect(bodyMetricInputSchema.parse(body)).toEqual(body);
  });

  it.for([
    [{}],
    [{ heightCm: null, weightKg: 75 }],
    [{ heightCm: 99.9 }],
    [{ heightCm: 250.1 }],
    [{ weightKg: 29.9 }],
    [{ weightKg: 300.1 }],
    [{ heightCm: 180, weightKg: 15 }],
  ])("rejects %j", ([body]) => {
    expect(bodyMetricInputSchema.safeParse(body).success).toBe(false);
  });
});
