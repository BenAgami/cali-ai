import { calculateAge, isBelowMinimumAge } from "@repo/common";

const at = (date: string, time = "12:00:00.000") =>
  new Date(`${date}T${time}Z`);

describe("calculateAge", () => {
  it.for([
    ["the day before the 16th birthday", "2010-06-15", "2026-06-14", 15],
    ["on the 16th birthday", "2010-06-15", "2026-06-15", 16],
    ["the day after the 16th birthday", "2010-06-15", "2026-06-16", 16],
    ["in an earlier month of the year", "2010-06-15", "2026-01-31", 15],
    ["in a later month of the year", "2010-06-15", "2026-12-01", 16],
    ["on the day of birth", "2026-06-15", "2026-06-15", 0],
    ["born on 29 February, on 28 February", "2008-02-29", "2025-02-28", 16],
    ["born on 29 February, on 1 March", "2008-02-29", "2025-03-01", 17],
    ["born on 29 February, in a leap year", "2008-02-29", "2024-02-29", 16],
    ["born on 29 February, a day early", "2008-02-29", "2024-02-28", 15],
  ] as const)("%s", ([_label, birthDate, today, expected]) => {
    expect(calculateAge(birthDate, at(today))).toBe(expected);
  });

  it.for([
    ["2026-06-14", "23:59:59.999", 15],
    ["2026-06-15", "00:00:00.000", 16],
  ] as const)("changes at midnight UTC: %s %s", ([date, time, expected]) => {
    expect(calculateAge("2010-06-15", at(date, time))).toBe(expected);
  });
});

describe("isBelowMinimumAge", () => {
  it.for([
    ["2026-06-14", true],
    ["2026-06-15", false],
    ["2026-06-16", false],
  ] as const)("on %s is %s", ([today, expected]) => {
    expect(isBelowMinimumAge("2010-06-15", at(today))).toBe(expected);
  });
});
