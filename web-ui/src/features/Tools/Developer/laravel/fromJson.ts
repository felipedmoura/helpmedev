import { guessForeignTable } from './ddl';
import { finishTable, type Column, type Table } from './table';

export type JsonTableResult = { ok: true; table: Table } | { ok: false; error: 'json' | 'notObject' };

const DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

function columnOf(name: string, values: unknown[]): Column {
  const present = values.filter((value) => value !== null && value !== undefined);
  const nullable = present.length < values.length;
  const sample = present[0];
  const base = { name, nullable, unique: false };

  if (sample === undefined) {
    return { ...base, type: 'string', length: 255, nullable: true };
  }
  if (typeof sample === 'boolean') {
    return { ...base, type: 'boolean' };
  }
  if (typeof sample === 'number') {
    if (present.every((value) => Number.isInteger(value))) {
      if (name === 'id') return { ...base, type: 'id', primary: true, nullable: false };
      if (name.endsWith('_id')) {
        return {
          ...base,
          type: 'bigInteger',
          unsigned: true,
          foreign: { table: guessForeignTable(name), column: 'id' },
        };
      }

      return {
        ...base,
        type: (present as number[]).some((value) => Math.abs(value) > 2_147_483_647) ? 'bigInteger' : 'integer',
      };
    }

    const scale = Math.max(...(present as number[]).map((value) => String(value).split('.')[1]?.length ?? 0), 2);

    return { ...base, type: 'decimal', precision: 10, scale: Math.min(scale, 8) };
  }
  if (typeof sample === 'string') {
    const strings = present.filter((value): value is string => typeof value === 'string');
    const all = (pattern: RegExp) => strings.every((value) => pattern.test(value));

    if (all(UUID)) {
      return name === 'id'
        ? { ...base, type: 'uuid', primary: true, nullable: false }
        : {
            ...base,
            type: 'uuid',
            ...(name.endsWith('_id') && { foreign: { table: guessForeignTable(name), column: 'id' } }),
          };
    }
    if (all(ULID)) return { ...base, type: 'ulid', primary: name === 'id' || undefined };
    if (all(DATE_TIME)) return { ...base, type: 'timestamp' };
    if (all(DATE)) return { ...base, type: 'date' };
    if (all(TIME)) return { ...base, type: 'time' };

    const longest = Math.max(...strings.map((value) => value.length));

    return longest > 255 ? { ...base, type: 'text' } : { ...base, type: 'string', length: 255 };
  }

  return { ...base, type: 'json' };
}

/** Columns from a sample record (or an array of records: optional fields become nullable). */
export function tableFromJson(json: string, name: string): JsonTableResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'json' };
  }

  const records = (Array.isArray(parsed) ? parsed : [parsed]).filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item),
  );

  if (records.length === 0) {
    return { ok: false, error: 'notObject' };
  }

  const keys = [...new Set(records.flatMap((record) => Object.keys(record)))];
  const columns = keys.map((key) =>
    columnOf(
      key,
      records.map((record) => record[key]),
    ),
  );

  return { ok: true, table: finishTable(name, columns) };
}
