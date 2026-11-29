/** Time-zone math on top of Intl only: no tz database is shipped, the browser's own one is used. */

export const defaultZones = [
  'America/Sao_Paulo',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Europe/Lisbon',
  'Asia/Tokyo',
];

const FALLBACK_ZONES = [
  'UTC',
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Fortaleza',
  'America/Noronha',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Bogota',
  'America/Buenos_Aires',
  'America/Santiago',
  'Europe/London',
  'Europe/Lisbon',
  'Europe/Madrid',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Moscow',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function allZones(): string[] {
  const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone');

  return supported && supported.length > 0 ? ['UTC', ...supported.filter((zone) => zone !== 'UTC')] : FALLBACK_ZONES;
}

export function isValidZone(zone: string): boolean {
  if (!zone.trim()) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(0);

    return true;
  } catch {
    return false;
  }
}

/** Minutes east of UTC for `zone` at the instant `date` (São Paulo → -180). */
export function offsetMinutes(date: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? '0');
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));

  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/** The instant at which the wall clock in `zone` shows `date` and `time` ("YYYY-MM-DD", "HH:mm"). */
export function fromZonedTime(date: string, time: string, zone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = /^(\d{1,2}):(\d{2})$/.exec(time.trim());

  if (!match || !clock || !isValidZone(zone)) {
    return null;
  }

  const wall = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(clock[1]), Number(clock[2]));

  if (Number(clock[1]) > 23 || Number(clock[2]) > 59) {
    return null;
  }

  // Two passes settle the offset even next to a daylight-saving change.
  let guess = wall - offsetMinutes(new Date(wall), zone) * 60_000;
  guess = wall - offsetMinutes(new Date(guess), zone) * 60_000;

  return new Date(guess);
}

export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const absolute = Math.abs(minutes);

  return `UTC${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`;
}

/** Whether `zone` is on daylight-saving time at `date`: its offset is above the lower of its January and July offsets. */
export function isDaylightSaving(date: Date, zone: string): boolean {
  const year = date.getUTCFullYear();
  const january = offsetMinutes(new Date(Date.UTC(year, 0, 1)), zone);
  const july = offsetMinutes(new Date(Date.UTC(year, 6, 1)), zone);

  return january !== july && offsetMinutes(date, zone) > Math.min(january, july);
}

export interface ZoneView {
  zone: string;
  /** "YYYY-MM-DD" in that zone. */
  date: string;
  time: string;
  offset: number;
  /** Hours ahead of the source zone (may be fractional, e.g. 2.5 for India from UTC+3). */
  difference: number;
  /** Calendar day relative to the source: -1, 0 or +1. */
  dayShift: number;
  dst: boolean;
}

export function viewIn(instant: Date, zone: string, sourceZone: string): ZoneView {
  const offset = offsetMinutes(instant, zone);
  const local = new Date(instant.getTime() + offset * 60_000);
  const sourceLocal = new Date(instant.getTime() + offsetMinutes(instant, sourceZone) * 60_000);
  const dayOf = (value: Date) => Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());

  return {
    zone,
    date: local.toISOString().slice(0, 10),
    time: local.toISOString().slice(11, 16),
    offset,
    difference: (offset - offsetMinutes(instant, sourceZone)) / 60,
    dayShift: Math.round((dayOf(local) - dayOf(sourceLocal)) / 86_400_000),
    dst: isDaylightSaving(instant, zone),
  };
}
