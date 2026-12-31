import type { BodyUnit } from "@repo/common";

/** How the marks of a ruler or dial are drawn. */
export type MarkLayout = {
  pixelsPerMark: number;
  /** Every how many marks one is long and has a number. */
  majorEvery: number;
  mediumEvery: number;
};

export const MARK_LAYOUTS: Record<BodyUnit, MarkLayout> = {
  cm: { pixelsPerMark: 9, majorEvery: 10, mediumEvery: 5 },
  ft: { pixelsPerMark: 14, majorEvery: 6, mediumEvery: 3 },
  kg: { pixelsPerMark: 9, majorEvery: 10, mediumEvery: 2 },
  lb: { pixelsPerMark: 9, majorEvery: 10, mediumEvery: 5 },
};

/** For screen readers. */
export const SPOKEN_UNITS: Record<BodyUnit, string> = {
  cm: "centimeters",
  ft: "feet and inches",
  kg: "kilograms",
  lb: "pounds",
};

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
