export type TimestampSource = 'seconds' | 'milliseconds' | 'date';

export type ParseTimestampResult = { ok: true; date: Date; source: TimestampSource } | { ok: false };

/** ECMAScript Date range limit (±8.64e15 ms). */
const MAX_MS = 8.64e15;

/**
 * Accepts Unix time in seconds or milliseconds (≥ 12 integer digits are read as
 * milliseconds, i.e. dates after 1973 in ms / after 5138 in s) or a date string
 * such as ISO 8601.
 */
export function parseTimestamp(input: string): ParseTimestampResult {
  const value = input.trim();

  if (value === '') {
    return { ok: false };
  }

  if (/^-?\d+(\.\d+)?$/.test(value)) {
    const integerDigits = value.replace(/^-/, '').split('.')[0]?.length ?? 0;
    const source: TimestampSource = integerDigits >= 12 ? 'milliseconds' : 'seconds';
    const ms = source === 'seconds' ? Number(value) * 1000 : Number(value);

    return Math.abs(ms) <= MAX_MS ? { ok: true, date: new Date(ms), source } : { ok: false };
  }

  const ms = Date.parse(value);

  return Number.isNaN(ms) ? { ok: false } : { ok: true, date: new Date(ms), source: 'date' };
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

/** Human relative time ("3 days ago", "em 2 horas") in the given locale. */
export function formatRelative(date: Date, locale: string | undefined, now: number = Date.now()): string {
  const diffSeconds = (date.getTime() - now) / 1000;
  const [unit, size] = UNITS.find(([, seconds]) => Math.abs(diffSeconds) >= seconds) ?? ['second', 1];

  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(diffSeconds / size), unit);
}

export interface TimestampViews {
  seconds: string;
  milliseconds: string;
  iso: string;
  rfc7231: string;
  local: string;
  relative: string;
}

export function timestampViews(
  date: Date,
  locale: string | undefined,
  timeZone?: string,
  now?: number,
): TimestampViews {
  const ms = date.getTime();

  return {
    seconds: String(Math.floor(ms / 1000)),
    milliseconds: String(ms),
    iso: date.toISOString(),
    rfc7231: date.toUTCString(),
    local: new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'long', timeZone }).format(date),
    relative: formatRelative(date, locale, now),
  };
}
