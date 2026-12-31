import { z } from "zod";

import { MAXIMUM_AGE } from "../constants/age";

const todayInUtc = (): string => new Date().toISOString().slice(0, 10);

/** Being born on this date or earlier means being older than the maximum. */
const latestTooOldDate = (today: string): string => {
  const year = Number(today.slice(0, 4)) - (MAXIMUM_AGE + 1);
  return `${year}${today.slice(4)}`;
};

/**
 * A "YYYY-MM-DD" date that a living person can be born on. It doesn't check the
 * minimum age, which has its own error. Dates in this format compare as text.
 */
export const birthDateSchema = z.iso
  .date("Enter a real date.")
  .refine((birthDate) => birthDate <= todayInUtc(), {
    message: "The birth date can't be in the future.",
    abort: true,
  })
  .refine((birthDate) => birthDate > latestTooOldDate(todayInUtc()), {
    message: "Check the year of the birth date.",
  });
