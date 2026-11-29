export interface CronField {
  /** Allowed values, ascending. */
  values: number[];
  /** `true` when the field is `*` (or `?`), which matters for the day-of-month / day-of-week rule. */
  any: boolean;
  /** Original token, for explanations. */
  source: string;
}

export interface CronSchedule {
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

export type CronParse = { ok: true; schedule: CronSchedule } | { ok: false; error: 'fields' | 'syntax' | 'range' };

const aliases: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function toNumber(token: string, names: readonly string[] | undefined, offset: number): number {
  const index = names?.indexOf(token.toUpperCase()) ?? -1;

  if (index >= 0) {
    return index + offset;
  }

  return /^\d+$/.test(token) ? Number(token) : Number.NaN;
}

function parseField(
  source: string,
  min: number,
  max: number,
  names?: readonly string[],
  nameOffset = 0,
): CronField | 'syntax' | 'range' {
  const values = new Set<number>();

  for (const part of source.split(',')) {
    const [rangePart = '', stepPart, extra] = part.split('/');

    if (extra !== undefined || rangePart === '') {
      return 'syntax';
    }

    const step = stepPart === undefined ? 1 : Number(stepPart);

    if (!Number.isInteger(step) || step < 1) {
      return 'syntax';
    }

    let from: number;
    let to: number;

    if (rangePart === '*' || rangePart === '?') {
      from = min;
      to = max;
    } else if (rangePart.includes('-')) {
      const [a = '', b = ''] = rangePart.split('-');

      from = toNumber(a, names, nameOffset);
      to = toNumber(b, names, nameOffset);
    } else {
      from = toNumber(rangePart, names, nameOffset);
      to = stepPart === undefined ? from : max;
    }

    if (Number.isNaN(from) || Number.isNaN(to)) {
      return 'syntax';
    }
    // Day-of-week 7 is Sunday in many crontabs.
    const normalize = (value: number) => (max === 6 && value === 7 ? 0 : value);

    if (from < min || to > (max === 6 ? 7 : max) || from > to) {
      return 'range';
    }

    for (let value = from; value <= to; value += step) {
      values.add(normalize(value));
    }
  }

  return { values: [...values].sort((a, b) => a - b), any: source === '*' || source === '?', source };
}

export function parseCron(expression: string): CronParse {
  const text = expression.trim();
  const fields = (aliases[text.toLowerCase()] ?? text).split(/\s+/);

  if (fields.length !== 5) {
    return { ok: false, error: 'fields' };
  }

  const [m, h, dom, mon, dow] = fields as [string, string, string, string, string];
  const parsed = [
    parseField(m, 0, 59),
    parseField(h, 0, 23),
    parseField(dom, 1, 31),
    parseField(mon, 1, 12, monthNames, 1),
    parseField(dow, 0, 6, dayNames, 0),
  ];

  for (const field of parsed) {
    if (typeof field === 'string') {
      return { ok: false, error: field };
    }
  }

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parsed as CronField[] as [
    CronField,
    CronField,
    CronField,
    CronField,
    CronField,
  ];

  return { ok: true, schedule: { minute, hour, dayOfMonth, month, dayOfWeek } };
}

function dayMatches(schedule: CronSchedule, date: Date): boolean {
  const domOk = schedule.dayOfMonth.values.includes(date.getDate());
  const dowOk = schedule.dayOfWeek.values.includes(date.getDay());

  // Standard cron: when both day fields are restricted, either one may match.
  return !schedule.dayOfMonth.any && !schedule.dayOfWeek.any ? domOk || dowOk : domOk && dowOk;
}

/** The next `count` run times after `from`, in the local time zone. Gives up after ~8 years (e.g. 30 February). */
export function nextRuns(schedule: CronSchedule, from: Date, count: number): Date[] {
  const runs: Date[] = [];
  const cursor = new Date(from.getTime());

  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const limit = from.getTime() + 8 * 366 * 24 * 3600 * 1000;

  while (runs.length < count && cursor.getTime() < limit) {
    if (!schedule.month.values.includes(cursor.getMonth() + 1) || !dayMatches(schedule, cursor)) {
      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(0, 0, 0, 0);
    } else if (!schedule.hour.values.includes(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
    } else if (!schedule.minute.values.includes(cursor.getMinutes())) {
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
    } else {
      runs.push(new Date(cursor.getTime()));
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
    }
  }

  return runs;
}

export type FieldKind = 'any' | 'step' | 'range' | 'list' | 'single';

export interface FieldExplanation {
  kind: FieldKind;
  /** Raw numbers used by the translated template. */
  from?: number;
  to?: number;
  step?: number;
  list?: number[];
}

/** Classifies a field so the UI can phrase it in any language. */
export function explainField(field: CronField): FieldExplanation {
  const { source, values } = field;

  if (field.any) {
    return { kind: 'any' };
  }
  if (/^\*\/\d+$/.test(source)) {
    return { kind: 'step', step: Number(source.slice(2)) };
  }
  if (values.length === 1) {
    return { kind: 'single', from: values[0] };
  }
  if (!source.includes(',') && source.includes('-') && !source.includes('/')) {
    return { kind: 'range', from: values[0], to: values[values.length - 1] };
  }

  return { kind: 'list', list: values };
}
