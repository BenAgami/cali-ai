export type HeightUnit = "cm" | "ft";
export type WeightUnit = "kg" | "lb";

const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);
const CM_PER_INCH = 2.54;
const KG_PER_LB = 0.45359237;

/** Heights and weights are stored with one decimal. */
export const roundToTenth = (value: number): number =>
  Math.round(value * 10) / 10;

const regionFromLocale = (locale: string): string | undefined =>
  locale
    .split(/[-_]/)
    .slice(1)
    .find((part) => /^[A-Z]{2}$/.test(part));

/** The units people in the region of a locale such as "en-US" are used to. */
export const getDefaultUnits = (
  locale: string,
): { heightUnit: HeightUnit; weightUnit: WeightUnit } => {
  const region = regionFromLocale(locale);
  return region && IMPERIAL_REGIONS.has(region)
    ? { heightUnit: "ft", weightUnit: "lb" }
    : { heightUnit: "cm", weightUnit: "kg" };
};

export const feetInchesToCm = (feet: number, inches: number): number =>
  (feet * 12 + inches) * CM_PER_INCH;

export const cmToFeetInches = (
  cm: number,
): { feet: number; inches: number } => {
  const total = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(total / 12), inches: total % 12 };
};

export const lbToKg = (lb: number): number => lb * KG_PER_LB;

export const kgToLb = (kg: number): number => kg / KG_PER_LB;

/** For reading, such as "178 cm" or "5'10\"". */
export const formatHeight = (cm: number, unit: HeightUnit): string => {
  if (unit === "cm") return `${roundToTenth(cm)} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet}'${inches}"`;
};

/** For reading, such as "72.4 kg" or "160 lb". */
export const formatWeight = (kg: number, unit: WeightUnit): string =>
  unit === "kg" ? `${roundToTenth(kg)} kg` : `${Math.round(kgToLb(kg))} lb`;
