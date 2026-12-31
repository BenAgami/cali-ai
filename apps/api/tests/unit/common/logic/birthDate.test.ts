import {
  calculateAge,
  getBirthYearRange,
  getDaysInMonth,
  getStartingBirthDate,
  toBirthDate,
  toBirthDateParts,
} from "@repo/common";

const NOW = new Date("2026-12-31T23:30:00.000Z");

describe("getDaysInMonth", () => {
  it.for([
    [2001, 1, 31],
    [2001, 4, 30],
    [2001, 2, 28],
    [2004, 2, 29],
    [2000, 2, 29],
    [2001, 12, 31],
  ] as const)("counts the days of %d-%d", ([year, month, days]) => {
    expect(getDaysInMonth(year, month)).toBe(days);
  });
});

describe("birth date parts", () => {
  it("splits a date and puts it back together", () => {
    const parts = toBirthDateParts("2001-06-05");

    expect(parts).toEqual({ year: 2001, month: 6, day: 5 });
    expect(toBirthDate(parts)).toBe("2001-06-05");
  });

  it.for([
    [{ year: 2001, month: 6, day: 31 }, "2001-06-30"],
    [{ year: 2001, month: 2, day: 29 }, "2001-02-28"],
    [{ year: 2004, month: 2, day: 31 }, "2004-02-29"],
  ] as const)("moves %j to the last day of the month", ([parts, expected]) => {
    expect(toBirthDate(parts)).toBe(expected);
  });
});

describe("birth date picker range", () => {
  it("ends last year, so no date is in the future", () => {
    expect(getBirthYearRange(NOW)).toEqual({ min: 1926, max: 2025 });
  });

  it("starts at the birth year of someone who turns 100 later this year", () => {
    const now = new Date("2026-03-01T12:00:00.000Z");
    const { min } = getBirthYearRange(now);

    expect(min).toBe(1926);
    expect(calculateAge("1926-06-15", now)).toBe(99);
  });

  it("starts at an adult's date inside the range", () => {
    expect(getStartingBirthDate(NOW)).toBe("2001-06-15");
  });
});
