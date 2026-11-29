import { finishTable, plural, type Column, type Table } from './table';

export type DdlResult =
  { ok: true; table: Table; skipped: string[] } | { ok: false; error: 'noCreateTable' | 'noColumns' };

const unquote = (value: string): string => value.trim().replace(/^[`"[]|[`"\]]$/g, '');
const identifier = (value: string): string => unquote(value.split('.').at(-1) ?? value);

/** Splits on commas that are not inside parentheses or quotes. */
function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';

  for (const char of body) {
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === "'" || char === '"' || char === '`') {
      quote = char;
    } else if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    } else if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());

  return parts;
}

const list = (value: string): string[] => splitTopLevel(value).map(identifier);

function typeOf(
  raw: string,
): Pick<Column, 'type' | 'length' | 'precision' | 'scale' | 'unsigned' | 'enumValues'> & { serial?: boolean } {
  const sql = raw.toLowerCase();
  const args = /\(([^)]*)\)/.exec(raw)?.[1];
  const numbers = args?.split(',').map((value) => Number(value.trim())) ?? [];
  const unsigned = /\bunsigned\b/.test(sql) || undefined;
  const base = /^[a-z ]+/.exec(sql.replace(/\(.*$/, ''))?.[0].trim() ?? sql;

  if (/^(big)?serial|^serial8/.test(base))
    return {
      type: base.startsWith('big') || base === 'serial8' ? 'bigInteger' : 'integer',
      serial: true,
      unsigned: true,
    };
  if (base.startsWith('enum')) {
    return {
      type: 'enum',
      enumValues: [...(args ?? '').matchAll(/'((?:[^']|'')*)'/g)].map((match) => (match[1] ?? '').replace(/''/g, "'")),
    };
  }
  if (base === 'tinyint' && numbers[0] === 1) return { type: 'boolean' };
  if (/^(bool|boolean|bit)$/.test(base)) return { type: 'boolean' };
  if (/^(bigint|int8)/.test(base)) return { type: 'bigInteger', unsigned };
  if (/^(smallint|int2|mediumint)/.test(base)) return { type: 'smallInteger', unsigned };
  if (/^tinyint/.test(base)) return { type: 'tinyInteger', unsigned };
  if (/^(int|integer|int4)\b/.test(base)) return { type: 'integer', unsigned };
  if (/^(decimal|numeric|money)/.test(base))
    return { type: 'decimal', precision: numbers[0] || 10, scale: numbers[1] ?? (numbers[0] ? 0 : 2) };
  if (/^(float|double|real)/.test(base)) return { type: 'float' };
  if (/^(varchar|character varying|nvarchar|varchar2)/.test(base)) return { type: 'string', length: numbers[0] || 255 };
  if (/^(char|character|nchar)\b/.test(base))
    return numbers[0] === 36
      ? { type: 'uuid' }
      : numbers[0] === 26
        ? { type: 'ulid' }
        : { type: 'char', length: numbers[0] || 1 };
  if (/^(longtext|mediumtext)/.test(base)) return { type: 'longText' };
  if (/^(text|tinytext|citext|clob)/.test(base)) return { type: 'text' };
  if (/^jsonb?/.test(base)) return { type: 'json' };
  if (/^uuid/.test(base)) return { type: 'uuid' };
  if (/^(datetime|smalldatetime)/.test(base)) return { type: 'dateTime' };
  if (/^(timestamp|timestamptz)/.test(base)) return { type: 'timestamp' };
  if (/^date\b/.test(base)) return { type: 'date' };
  if (/^(time|timetz)\b/.test(base)) return { type: 'time' };
  if (/^(blob|bytea|binary|varbinary|longblob|mediumblob)/.test(base)) return { type: 'binary' };

  return { type: 'string', length: 255 };
}

const REFERENCES =
  /references\s+([`"\w.[\]]+)\s*(?:\(\s*([`"\w[\]]+)\s*\))?(?:[\s\S]*?on\s+delete\s+(cascade|set null|restrict|no action))?/i;

function parseColumn(definition: string): Column | undefined {
  const match = /^([`"[]?[\w$]+[`"\]]?)\s+(.+)$/s.exec(definition);

  if (!match?.[1] || !match[2]) {
    return undefined;
  }

  const name = unquote(match[1]);
  const rest = match[2];
  // The type ends where the first constraint keyword starts.
  const typeText =
    /^(.*?)(?=\s+(?:not\s+null|null|default|primary|unique|references|auto_increment|autoincrement|generated|identity|check|comment|constraint|collate|character\s+set|on\s+update)\b|$)/is.exec(
      rest,
    )?.[1] ?? rest;
  const type = typeOf(typeText);
  const lower = rest.toLowerCase();
  const reference = REFERENCES.exec(rest);
  const defaultMatch = /\bdefault\s+('(?:[^']|'')*'|\([^)]*\)|[^\s,]+(?:\(\))?)/i.exec(rest);
  const identity =
    Boolean(type.serial) ||
    /auto_?increment|autoincrement|generated\s+(always|by default)\s+as\s+identity|\bidentity\b/.test(lower);
  const primary = /primary\s+key/.test(lower);
  const column: Column = {
    name,
    type: type.type,
    length: type.length,
    precision: type.precision,
    scale: type.scale,
    unsigned: type.unsigned,
    enumValues: type.enumValues,
    nullable: !/not\s+null/.test(lower) && !primary && !identity,
    unique: /\bunique\b/.test(lower),
    primary,
    default:
      defaultMatch?.[1] && !/^null$/i.test(defaultMatch[1]) ? defaultMatch[1].replace(/::[\w ]+$/, '') : undefined,
  };

  if (reference?.[1]) {
    column.foreign = {
      table: identifier(reference[1]),
      column: reference[2] ? unquote(reference[2]) : 'id',
      onDelete: reference[3]?.toLowerCase(),
    };
  }
  if (identity && primary && /integer/i.test(column.type)) {
    column.type = 'id';
  }
  if (identity && !primary) {
    column.primary = name === 'id' || undefined;
    if (name === 'id') column.type = 'id';
  }

  return column;
}

/** Reads one `CREATE TABLE` (MySQL, PostgreSQL, SQLite): columns, types, NULL, DEFAULT, PK, UNIQUE and foreign keys. */
export function parseCreateTable(sql: string): DdlResult {
  const cleaned = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const header = /create\s+(?:temporary\s+)?table\s+(?:if\s+not\s+exists\s+)?([`"\w.[\]]+)\s*\(/i.exec(cleaned);

  if (!header?.[1]) {
    return { ok: false, error: 'noCreateTable' };
  }

  // Find the matching closing parenthesis of the column list.
  let depth = 1;
  let end = header.index + header[0].length;

  while (end < cleaned.length && depth > 0) {
    const char = cleaned[end];

    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    end += 1;
  }

  const body = cleaned.slice(header.index + header[0].length, end - 1);
  const columns: Column[] = [];
  const skipped: string[] = [];
  const byName = (name: string) => columns.find((column) => column.name === name);

  for (const part of splitTopLevel(body)) {
    const constraint = part.replace(/^constraint\s+[`"\w[\]]+\s+/i, '');
    const lower = constraint.toLowerCase();

    if (lower.startsWith('primary key')) {
      const keys = list(/\(([^)]*)\)/.exec(constraint)?.[1] ?? '');

      for (const key of keys) {
        const column = byName(key);

        if (column) {
          column.primary = true;
          column.nullable = false;
          if (keys.length === 1 && key === 'id' && /integer/i.test(column.type)) column.type = 'id';
        }
      }
      continue;
    }
    if (/^unique\b/.test(lower)) {
      const keys = list(/\(([^)]*)\)/.exec(constraint)?.[1] ?? '');
      const column = keys.length === 1 ? byName(keys[0] ?? '') : undefined;

      if (column) column.unique = true;
      else skipped.push(part);
      continue;
    }
    if (lower.startsWith('foreign key')) {
      const keys = list(/\(([^)]*)\)/.exec(constraint)?.[1] ?? '');
      const reference = REFERENCES.exec(constraint);
      const column = keys.length === 1 ? byName(keys[0] ?? '') : undefined;

      if (column && reference?.[1]) {
        column.foreign = {
          table: identifier(reference[1]),
          column: reference[2] ? unquote(reference[2]) : 'id',
          onDelete: reference[3]?.toLowerCase(),
        };
      } else {
        skipped.push(part);
      }
      continue;
    }
    if (/^(key|index|fulltext|spatial|check|exclude)\b/.test(lower)) {
      skipped.push(part);
      continue;
    }

    const column = parseColumn(part);

    if (column) columns.push(column);
    else skipped.push(part);
  }

  if (columns.length === 0) {
    return { ok: false, error: 'noColumns' };
  }

  return { ok: true, table: finishTable(identifier(header[1]), columns), skipped };
}

/** Guesses the table a `*_id` column points to ("customer_id" → "customers"). */
export const guessForeignTable = (column: string): string => plural(column.replace(/_id$/, ''));
