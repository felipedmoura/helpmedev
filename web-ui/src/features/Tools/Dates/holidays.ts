import { toIsoDate } from './dates';

export type HolidayId =
  | 'newYear'
  | 'carnivalMonday'
  | 'carnivalTuesday'
  | 'goodFriday'
  | 'easter'
  | 'tiradentes'
  | 'labourDay'
  | 'corpusChristi'
  | 'independence'
  | 'ourLady'
  | 'allSouls'
  | 'republic'
  | 'blackConsciousness'
  | 'christmas';

export interface Holiday {
  id: HolidayId;
  date: string;
  /** Optional point (ponto facultativo) or a date that is not a day off by federal law. */
  optional: boolean;
}

/** Easter Sunday (Meeus/Jones/Butcher algorithm), as a UTC date. */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(Date.UTC(year, month - 1, day));
}

const shift = (date: Date, days: number): Date => new Date(date.getTime() + days * 86_400_000);

/** Brazilian national holidays of `year`. Black Consciousness Day is national since 2024 (Law 14.759/2023). */
export function brazilianHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const fixed = (id: HolidayId, month: number, day: number, optional = false): Holiday => ({
    id,
    date: toIsoDate(new Date(Date.UTC(year, month - 1, day))),
    optional,
  });
  const moving = (id: HolidayId, offset: number, optional = false): Holiday => ({
    id,
    date: toIsoDate(shift(easter, offset)),
    optional,
  });

  return [
    fixed('newYear', 1, 1),
    moving('carnivalMonday', -48, true),
    moving('carnivalTuesday', -47, true),
    moving('goodFriday', -2),
    moving('easter', 0),
    fixed('tiradentes', 4, 21),
    fixed('labourDay', 5, 1),
    moving('corpusChristi', 60, true),
    fixed('independence', 9, 7),
    fixed('ourLady', 10, 12),
    fixed('allSouls', 11, 2),
    fixed('republic', 11, 15),
    ...(year >= 2024 ? [fixed('blackConsciousness', 11, 20)] : []),
    fixed('christmas', 12, 25),
  ].sort((x, y) => x.date.localeCompare(y.date));
}

function holidaySet(from: Date, to: Date, includeOptional: boolean): Set<string> {
  const set = new Set<string>();

  for (let year = from.getUTCFullYear(); year <= to.getUTCFullYear(); year += 1) {
    for (const holiday of brazilianHolidays(year)) {
      if (!holiday.optional || includeOptional) {
        set.add(holiday.date);
      }
    }
  }

  return set;
}

const isWeekend = (date: Date): boolean => date.getUTCDay() === 0 || date.getUTCDay() === 6;

/** Business days between two dates (start excluded, end included), skipping weekends and holidays. Negative if reversed. */
export function businessDaysBetween(start: Date, end: Date, includeOptionalHolidays = false): number {
  const sign = end < start ? -1 : 1;
  const [from, to] = sign === 1 ? [start, end] : [end, start];
  const holidays = holidaySet(from, to, includeOptionalHolidays);
  let count = 0;

  for (let day = shift(from, 1); day <= to; day = shift(day, 1)) {
    if (!isWeekend(day) && !holidays.has(toIsoDate(day))) {
      count += 1;
    }
  }

  return count * sign;
}

/** The date `amount` business days after (or before, if negative) `start`. */
export function addBusinessDays(start: Date, amount: number, includeOptionalHolidays = false): Date {
  const step = amount < 0 ? -1 : 1;
  const reach = Math.abs(amount) * 2 + 400;
  const holidays = holidaySet(shift(start, -reach), shift(start, reach), includeOptionalHolidays);
  let remaining = Math.abs(amount);
  let day = start;

  while (remaining > 0) {
    day = shift(day, step);

    if (!isWeekend(day) && !holidays.has(toIsoDate(day))) {
      remaining -= 1;
    }
  }

  return day;
}
