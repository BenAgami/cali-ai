import { MAXIMUM_AGE } from "../constants/age";

/** The month counts from 1, as in the date itself. */
export type BirthDateParts = { year: number; month: number; day: number };

const STARTING_AGE = 25;

const pad = (value: number, length: number): string =>
  String(value).padStart(length, "0");

export const getDaysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

export const toBirthDateParts = (birthDate: string): BirthDateParts => ({
  year: Number(birthDate.slice(0, 4)),
  month: Number(birthDate.slice(5, 7)),
  day: Number(birthDate.slice(8, 10)),
});

/** A day the month doesn't have, such as 31 June, becomes its last day. */
export const toBirthDate = ({ year, month, day }: BirthDateParts): string =>
  [
    pad(year, 4),
    pad(month, 2),
    pad(Math.min(day, getDaysInMonth(year, month)), 2),
  ].join("-");

/**
 * The years to choose from. The first one is for people of the maximum age who
 * haven't had their birthday yet this year. The last one can't give a date in
 * the future.
 */
export const getBirthYearRange = (now: Date): { min: number; max: number } => ({
  min: now.getUTCFullYear() - MAXIMUM_AGE - 1,
  max: now.getUTCFullYear() - 1,
});

/** Where the birth date picker starts. It isn't an answer until it is moved. */
export const getStartingBirthDate = (now: Date): string =>
  toBirthDate({ year: now.getUTCFullYear() - STARTING_AGE, month: 6, day: 15 });
