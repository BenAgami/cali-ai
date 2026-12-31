import {
  BODY_SCALES,
  bodyMetricInputSchema,
  type BodyUnit,
  formatBodyValue,
  fromScaleValue,
  isOnBodyScale,
  nudgeBodyValue,
  parseBodyValue,
  toScaleValue,
} from "@repo/common";

const HEIGHT_UNITS = ["cm", "ft"] as const;
const WEIGHT_UNITS = ["kg", "lb"] as const;
const UNITS: readonly BodyUnit[] = [...HEIGHT_UNITS, ...WEIGHT_UNITS];

const isAccepted = (metric: number, unit: BodyUnit) =>
  bodyMetricInputSchema.safeParse(
    unit === "cm" || unit === "ft"
      ? { heightCm: metric }
      : { weightKg: metric },
  ).success;

describe("body scales", () => {
  it.for(UNITS)("only offers %s values that the API accepts", (unit) => {
    const { min, max } = BODY_SCALES[unit];

    expect(isAccepted(fromScaleValue(min, unit), unit)).toBe(true);
    expect(isAccepted(fromScaleValue(max, unit), unit)).toBe(true);
  });

  it.for(UNITS)(
    "keeps every %s mark when it is saved and read back",
    (unit) => {
      const { min, max, step } = BODY_SCALES[unit];

      for (let value = min; value <= max; value += step) {
        const saved = fromScaleValue(value, unit);
        expect(Math.round(toScaleValue(saved, unit) / step) * step).toBe(value);
      }
    },
  );

  it.for([
    ["cm", 20, 100],
    ["cm", 900, 250],
    ["kg", 1, 30],
    ["lb", 9000, 299.8],
  ] as const)("keeps %s %d inside the limits", ([unit, value, expected]) => {
    expect(fromScaleValue(value, unit)).toBe(expected);
  });

  it("knows which values are on the scale", () => {
    expect(isOnBodyScale(100, "cm")).toBe(true);
    expect(isOnBodyScale(99, "cm")).toBe(false);
    expect(isOnBodyScale(301, "kg")).toBe(false);
  });
});

describe("nudgeBodyValue", () => {
  it.for([
    ["cm", 178, 1, 179],
    ["cm", 177.8, 1, 179],
    ["kg", 72.4, 1, 72.5],
    ["kg", 72.4, -1, 72.3],
    ["ft", 177.8, 1, 180.3],
    ["lb", 72.6, -1, 72.1],
    ["cm", 250, 1, 250],
    ["kg", 30, -1, 30],
    ["lb", 300, 1, 300],
    ["lb", 30, -1, 30],
    ["ft", 100, -1, 100],
  ] as const)("moves %s %d by %d", ([unit, metric, direction, expected]) => {
    expect(nudgeBodyValue(metric, unit, direction)).toBe(expected);
  });

  it.for(UNITS)("changes the shown %s value on every press", (unit) => {
    const { min, max } = BODY_SCALES[unit];
    let metric = fromScaleValue(min, unit);

    while (metric < fromScaleValue(max, unit)) {
      const next = nudgeBodyValue(metric, unit, 1);
      expect(formatBodyValue(next, unit)).not.toBe(
        formatBodyValue(metric, unit),
      );
      metric = next;
    }
  });
});

describe("formatBodyValue", () => {
  it.for([
    ["cm", 177.8, "178"],
    ["ft", 177.8, "5′10″"],
    ["ft", 182.8, "6′0″"],
    ["kg", 72, "72.0"],
    ["lb", 72.6, "160"],
  ] as const)("shows %s %d as %s", ([unit, metric, expected]) => {
    expect(formatBodyValue(metric, unit)).toBe(expected);
  });
});

describe("parseBodyValue", () => {
  it.for([
    ["cm", "178", 178],
    ["kg", "72,4", 72.4],
    ["kg", " 72.4 kg", 72.4],
    ["ft", "5′10″", 70],
    ["ft", "5 10", 70],
    ["ft", "5.10", 70],
    ["ft", "5'1\"", 61],
    ["ft", "5.11", 71],
    ["ft", "6", 72],
  ] as const)("reads %s %j", ([unit, text, expected]) => {
    expect(parseBodyValue(text, unit)).toBe(expected);
  });

  it.for([
    ["cm", ""],
    ["kg", "."],
    ["ft", "″"],
    ["ft", "510"],
    ["ft", "5.12"],
    ["ft", "5.25"],
  ] as const)("doesn't guess what %s %j means", ([unit, text]) => {
    expect(parseBodyValue(text, unit)).toBeNull();
  });
});
