/** All date math runs on UTC calendar days, so daylight-saving changes never shift a result. */
const DAY_MS = 86_400_000;

export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const [, year, month, day] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

export const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

export function todayIso(): string {
  const now = new Date();

  return toIsoDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export interface DateDifference {
  /** Signed days from `from` to `to`. */
  days: number;
  weeks: number;
  weekDays: number;
  years: number;
  months: number;
  /** Remaining days after whole years and months. */
  remainderDays: number;
  businessDays: number;
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

export function dateDifference(from: Date, to: Date, inclusive = false): DateDifference {
  const [start, end] = from <= to ? [from, to] : [to, from];
  const days = daysBetween(start, end) + (inclusive ? 1 : 0);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();

  if (end.getUTCDate() < start.getUTCDate()) {
    months--;
  }

  const anchor = addMonths(start, months);
  const remainderDays = daysBetween(anchor, end) + (inclusive ? 1 : 0);

  let businessDays = 0;

  for (let offset = 0; offset < days; offset++) {
    const weekday = new Date(start.getTime() + offset * DAY_MS).getUTCDay();

    if (weekday !== 0 && weekday !== 6) {
      businessDays++;
    }
  }

  return {
    days: from <= to ? days : -days,
    weeks: Math.floor(days / 7),
    weekDays: days % 7,
    years: Math.floor(months / 12),
    months: months % 12,
    remainderDays,
    businessDays,
  };
}

/** Adds calendar months, clamping to the last day of shorter months (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, months: number): Date {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export type DateUnit = 'days' | 'weeks' | 'months' | 'years';

export function shiftDate(date: Date, amount: number, unit: DateUnit): Date {
  switch (unit) {
    case 'weeks':
      return new Date(date.getTime() + amount * 7 * DAY_MS);
    case 'months':
      return addMonths(date, amount);
    case 'years':
      return addMonths(date, amount * 12);
    default:
      return new Date(date.getTime() + amount * DAY_MS);
  }
}
