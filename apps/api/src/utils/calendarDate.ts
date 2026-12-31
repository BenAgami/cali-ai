/**
 * Prisma reads and writes a `@db.Date` column as midnight UTC, so both
 * directions stay in UTC. Local time could move the date by a day.
 */
export const toCalendarDate = (date: Date): string =>
  date.toISOString().slice(0, 10);

export const fromCalendarDate = (value: string): Date =>
  new Date(`${value}T00:00:00.000Z`);
