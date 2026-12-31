import { MINIMUM_AGE } from "../constants/age";

/**
 * The age on the UTC calendar date of `now`, for a "YYYY-MM-DD" birth date.
 * Someone born on 29 February turns a year older on 1 March in other years.
 */
export const calculateAge = (birthDate: string, now: Date): number => {
  const today = now.toISOString().slice(0, 10);
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  const hadBirthdayThisYear = today.slice(5) >= birthDate.slice(5);
  return hadBirthdayThisYear ? years : years - 1;
};

export const isBelowMinimumAge = (birthDate: string, now: Date): boolean =>
  calculateAge(birthDate, now) < MINIMUM_AGE;
