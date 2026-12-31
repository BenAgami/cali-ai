import { HEIGHT_CM_LIMITS, WEIGHT_KG_LIMITS } from "../constants/bodyMetrics";
import {
  cmToFeetInches,
  feetInchesToCm,
  type HeightUnit,
  kgToLb,
  roundToTenth,
  type WeightUnit,
} from "./units";

export type BodyUnit = HeightUnit | WeightUnit;

/**
 * How a height or weight is picked in one unit. Every number is in that unit,
 * except that "ft" counts inches.
 */
export type BodyScale = {
  min: number;
  max: number;
  /** Between two marks of a ruler or dial. */
  step: number;
  /** What one press of - or + changes. */
  nudge: number;
  /** How many of this unit are in one centimeter or kilogram. */
  perMetric: number;
};

const INCHES_PER_CM = 1 / feetInchesToCm(0, 1);
const LB_PER_KG = kgToLb(1);
const MAX_TYPED_FEET = 9;
const MAX_TYPED_INCHES = 11;

const toScale = (
  limits: { min: number; max: number },
  { step, nudge, perMetric }: Omit<BodyScale, "min" | "max">,
): BodyScale => ({
  // Whole units inside the limits, so the ends can always be saved.
  min: Math.ceil(limits.min * perMetric),
  max: Math.floor(limits.max * perMetric),
  step,
  nudge,
  perMetric,
});

export const BODY_SCALES: Record<BodyUnit, BodyScale> = {
  cm: toScale(HEIGHT_CM_LIMITS, { step: 1, nudge: 1, perMetric: 1 }),
  ft: toScale(HEIGHT_CM_LIMITS, {
    step: 1,
    nudge: 1,
    perMetric: INCHES_PER_CM,
  }),
  kg: toScale(WEIGHT_KG_LIMITS, { step: 0.5, nudge: 0.1, perMetric: 1 }),
  lb: toScale(WEIGHT_KG_LIMITS, { step: 1, nudge: 1, perMetric: LB_PER_KG }),
};

const clamp = (value: number, { min, max }: BodyScale): number =>
  Math.min(max, Math.max(min, value));

/** From the cm or kg that is saved to the unit of the scale. */
export const toScaleValue = (metric: number, unit: BodyUnit): number =>
  metric * BODY_SCALES[unit].perMetric;

/** Back to cm or kg, kept inside the limits. */
export const fromScaleValue = (value: number, unit: BodyUnit): number => {
  const scale = BODY_SCALES[unit];
  return roundToTenth(clamp(value, scale) / scale.perMetric);
};

export const isOnBodyScale = (value: number, unit: BodyUnit): boolean =>
  value >= BODY_SCALES[unit].min && value <= BODY_SCALES[unit].max;

/**
 * One press of - or +, from cm or kg to cm or kg. A value between the end of
 * the scale and the limit stays as it is, instead of moving the wrong way.
 */
export const nudgeBodyValue = (
  metric: number,
  unit: BodyUnit,
  direction: 1 | -1,
): number => {
  const { nudge } = BODY_SCALES[unit];
  const steps = Math.round(toScaleValue(metric, unit) / nudge) + direction;
  const next = fromScaleValue(steps * nudge, unit);
  return (next - metric) * direction > 0 ? next : metric;
};

/** The number alone, such as "178", "5′10″" or "72.4". */
export const formatBodyValue = (metric: number, unit: BodyUnit): string => {
  if (unit === "ft") {
    const { feet, inches } = cmToFeetInches(metric);
    return `${feet}′${inches}″`;
  }
  const value = toScaleValue(metric, unit);
  return unit === "kg" ? value.toFixed(1) : String(Math.round(value));
};

/**
 * Reads what someone typed, in the unit of the scale. Null when it isn't a
 * number. The result can be off the scale, see `isOnBodyScale`.
 */
export const parseBodyValue = (text: string, unit: BodyUnit): number | null => {
  if (unit === "ft") {
    // Anything between two numbers separates them: 5′10″, 5 10 and 5.10.
    const [feet, inches = 0] = (text.match(/\d+/g) ?? []).map(Number);
    return feet === undefined ||
      feet > MAX_TYPED_FEET ||
      inches > MAX_TYPED_INCHES
      ? null
      : feet * 12 + inches;
  }
  const number = /\d+(\.\d+)?/.exec(text.replace(",", "."));
  return number ? Number(number[0]) : null;
};
