export const logLevels = ['trace', 'debug', 'info', 'notice', 'warn', 'error', 'fatal'] as const;
export type LogLevel = (typeof logLevels)[number];
export type LogFormat = 'json' | 'laravel' | 'logfmt' | 'text';

export interface LogEntry {
  /** 1-based line where the entry starts. */
  line: number;
  raw: string;
  format: LogFormat;
  level?: LogLevel;
  /** Time as written in the log (epoch numbers turned into ISO). */
  time?: string;
  message: string;
  /** Remaining fields, nested objects kept. */
  fields: Record<string, unknown>;
  stack?: string;
}

const LEVEL_WORDS: Record<string, LogLevel> = {
  trace: 'trace',
  verbose: 'trace',
  debug: 'debug',
  dbg: 'debug',
  info: 'info',
  information: 'info',
  notice: 'notice',
  warn: 'warn',
  warning: 'warn',
  error: 'error',
  err: 'error',
  critical: 'fatal',
  crit: 'fatal',
  alert: 'fatal',
  emergency: 'fatal',
  emerg: 'fatal',
  fatal: 'fatal',
  panic: 'fatal',
};

/** Level names, pino numbers (10–60) and Monolog numbers (100–600). */
export function normalizeLevel(value: unknown): LogLevel | undefined {
  if (typeof value === 'number') {
    if (value >= 100) {
      return value >= 500
        ? 'fatal'
        : value >= 400
          ? 'error'
          : value >= 300
            ? 'warn'
            : value >= 250
              ? 'notice'
              : value >= 200
                ? 'info'
                : 'debug';
    }

    return value >= 60
      ? 'fatal'
      : value >= 50
        ? 'error'
        : value >= 40
          ? 'warn'
          : value >= 30
            ? 'info'
            : value >= 20
              ? 'debug'
              : 'trace';
  }

  return typeof value === 'string' ? LEVEL_WORDS[value.trim().toLowerCase()] : undefined;
}

function normalizeTime(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Seconds (slog/zap floats) or milliseconds (pino).
    const ms = value < 1e11 ? value * 1000 : value < 1e14 ? value : value / 1e6;

    return new Date(ms).toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  return undefined;
}

const LEVEL_KEYS = ['level', 'severity', 'lvl', 'level_name', 'loglevel', 'log.level'];
const TIME_KEYS = ['time', 'timestamp', 'ts', '@timestamp', 'datetime', 'date', 't'];
const MESSAGE_KEYS = ['msg', 'message', '@message', 'event', 'text'];

function stackOf(fields: Record<string, unknown>): string | undefined {
  const candidates = [
    fields.stack,
    fields.stack_trace,
    fields.stacktrace,
    (fields.error as Record<string, unknown> | undefined)?.stack,
    (fields.err as Record<string, unknown> | undefined)?.stack,
    (fields.exception as Record<string, unknown> | undefined)?.trace,
    ((fields.context as Record<string, unknown> | undefined)?.exception as Record<string, unknown> | undefined)?.trace,
  ];

  return candidates.find((value): value is string => typeof value === 'string' && value.length > 0);
}

function take(fields: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (fields[key] !== undefined && fields[key] !== '') {
      const value = fields[key];

      Reflect.deleteProperty(fields, key);

      return value;
    }
  }

  return undefined;
}

function fromObject(object: Record<string, unknown>, line: number, raw: string, format: LogFormat): LogEntry {
  const fields = { ...object };
  // Monolog writes both "level": 400 and "level_name": "ERROR"; the name wins and the number is dropped.
  const named = fields.level_name !== undefined;
  const level = normalizeLevel(take(fields, ['level_name', ...LEVEL_KEYS]));

  if (named) {
    delete fields.level;
  }

  const time = normalizeTime(take(fields, TIME_KEYS));
  const message = take(fields, MESSAGE_KEYS);
  const stack = stackOf(fields);

  return {
    line,
    raw,
    format,
    level,
    time,
    message: typeof message === 'string' ? message : message === undefined ? '' : JSON.stringify(message),
    fields,
    stack,
  };
}

/** `key=value key2="quoted value"` → object; undefined when the line is not logfmt. */
export function parseLogfmt(line: string): Record<string, string> | undefined {
  const pattern = /([\w.@-]+)=("(?:[^"\\]|\\.)*"|\S*)/g;
  const result: Record<string, string> = {};
  let count = 0;
  let consumed = 0;

  for (const match of line.matchAll(pattern)) {
    const [whole, key = '', value = ''] = match;

    result[key] = value.startsWith('"') ? value.slice(1, -1).replace(/\\(.)/g, '$1') : value;
    count += 1;
    consumed += whole.length;
  }

  // Mostly pairs, not a sentence with one "a=b" inside.
  return count >= 2 && consumed >= line.replace(/\s/g, '').length * 0.6 ? result : undefined;
}

const LARAVEL =
  /^\[(?<time>\d{4}-\d{2}-\d{2}[ T][\d:.]+(?:[+-]\d{2}:?\d{2})?)\] (?<env>[\w-]+)\.(?<level>[A-Z]+): (?<rest>.*)$/;
const TEXT =
  /^(?<time>\d{4}-\d{2}-\d{2}[ T][\d:.,]+(?:Z|[+-]\d{2}:?\d{2})?)?\s*\[?(?<level>TRACE|DEBUG|INFO|NOTICE|WARN(?:ING)?|ERROR|ERR|CRIT(?:ICAL)?|FATAL|PANIC)\]?:?\s+(?<rest>.*)$/i;
const CONTINUATION = /^(\s|#\d+ |at |Caused by|\[stacktrace\]|Stack trace:|\{main\}|"\}|Traceback|\.\.\. \d+ more)/;

function laravelEntry(match: RegExpExecArray, line: number, raw: string): LogEntry {
  const groups = match.groups ?? {};
  let message = groups.rest ?? '';
  let fields: Record<string, unknown> = { env: groups.env };
  // Trailing context: `message {"a":1} []`.
  const context = /^(.*?)\s(\{.*\}|\[\])\s(\{.*\}|\[\])\s*$/.exec(message) ?? /^(.*?)\s(\{.*\})\s*$/.exec(message);

  if (context) {
    try {
      const parsed = JSON.parse(context[2] ?? '{}') as unknown;

      message = context[1] ?? message;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        fields = { ...fields, ...(parsed as Record<string, unknown>) };
      }
    } catch {
      // Not JSON after all: keep the whole message.
    }
  }

  return {
    line,
    raw,
    format: 'laravel',
    level: normalizeLevel(groups.level),
    time: groups.time,
    message,
    fields,
    stack: stackOf(fields),
  };
}

export function parseLogs(text: string): LogEntry[] {
  const entries: LogEntry[] = [];
  const lines = text.replace(/\r/g, '').split('\n');

  lines.forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    const previous = entries.at(-1);

    if (!trimmed) {
      return;
    }
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;

        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          entries.push(fromObject(parsed as Record<string, unknown>, line, raw, 'json'));

          return;
        }
      } catch {
        // Fall through to the other formats.
      }
    }

    const laravel = LARAVEL.exec(trimmed);

    if (laravel) {
      entries.push(laravelEntry(laravel, line, raw));

      return;
    }
    if (previous && previous.format !== 'json' && CONTINUATION.test(raw)) {
      previous.stack = previous.stack ? `${previous.stack}\n${raw}` : raw;
      previous.raw += `\n${raw}`;

      return;
    }

    const logfmt = parseLogfmt(trimmed);

    if (logfmt) {
      entries.push(fromObject(logfmt, line, raw, 'logfmt'));

      return;
    }

    const plain = TEXT.exec(trimmed);

    if (previous && !plain && CONTINUATION.test(raw)) {
      previous.stack = previous.stack ? `${previous.stack}\n${raw}` : raw;

      return;
    }

    entries.push({
      line,
      raw,
      format: 'text',
      level: normalizeLevel(plain?.groups?.level),
      time: plain?.groups?.time,
      message: plain?.groups?.rest ?? trimmed,
      fields: {},
    });
  });

  return entries;
}

/** Reads `a.b.c` inside the fields. */
export function fieldValue(fields: Record<string, unknown>, path: string): unknown {
  if (path in fields) {
    return fields[path];
  }

  return path
    .split('.')
    .reduce<unknown>(
      (value, key) => (value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined),
      fields,
    );
}

export interface LogFilter {
  levels: ReadonlySet<LogLevel | 'none'>;
  text: string;
  /** `key=value` (value substring, case-insensitive) or just `key` (field present). */
  field: string;
}

export function filterLogs(entries: readonly LogEntry[], filter: LogFilter): LogEntry[] {
  const needle = filter.text.trim().toLowerCase();
  const [key = '', ...rest] = filter.field.trim().split('=');
  const expected = rest.join('=').trim().toLowerCase();

  return entries.filter((entry) => {
    if (!filter.levels.has(entry.level ?? 'none')) {
      return false;
    }
    if (needle && !entry.raw.toLowerCase().includes(needle) && !entry.stack?.toLowerCase().includes(needle)) {
      return false;
    }
    if (key.trim()) {
      const value = key.trim() === 'message' ? entry.message : fieldValue(entry.fields, key.trim());

      if (value === undefined) {
        return false;
      }
      if (
        rest.length &&
        !(typeof value === 'string' ? value : JSON.stringify(value)).toLowerCase().includes(expected)
      ) {
        return false;
      }
    }

    return true;
  });
}

/** Most frequent messages, with digits and hex ids folded so "user 12" and "user 13" count together. */
export function topMessages(
  entries: readonly LogEntry[],
  limit = 5,
): { message: string; count: number; level?: LogLevel }[] {
  const groups = new Map<string, { message: string; count: number; level?: LogLevel }>();

  for (const entry of entries) {
    const key = entry.message.replace(/\b[0-9a-f]{8,}\b/gi, '#').replace(/\d+/g, '#');
    const current = groups.get(key);

    groups.set(key, {
      message: current?.message ?? entry.message,
      count: (current?.count ?? 0) + 1,
      level: current?.level ?? entry.level,
    });
  }

  return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}
