import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export type ConvertResult = { ok: true; output: string } | { ok: false; error: string };

const fail = (error: unknown): ConvertResult => ({
  ok: false,
  error: error instanceof Error ? error.message : String(error),
});

export function yamlToJson(input: string, indent = 2): ConvertResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  try {
    return { ok: true, output: JSON.stringify(parseYaml(input), null, indent) };
  } catch (error) {
    return fail(error);
  }
}

export function jsonToYaml(input: string): ConvertResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  try {
    return { ok: true, output: stringifyYaml(JSON.parse(input) as unknown, { indent: 2, lineWidth: 0 }) };
  } catch (error) {
    return fail(error);
  }
}

/* ------------------------------------------------------------------ CSV */

/** RFC 4180 parser: quoted fields, escaped quotes (`""`) and line breaks inside quotes. */
export function parseCsv(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input.charAt(index);

    if (quoted) {
      if (char === '"' && input.charAt(index + 1) === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input.charAt(index + 1) === '\n') {
        index += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => !(cells.length === 1 && cells[0] === ''));
}

const escapeCsv = (value: string, delimiter: string): string =>
  value.includes('"') || value.includes(delimiter) || /[\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export function csvToJson(input: string, delimiter: string, header: boolean, indent = 2): ConvertResult {
  const rows = parseCsv(input, delimiter);

  if (rows.length === 0) {
    return { ok: true, output: '' };
  }

  if (!header) {
    return { ok: true, output: JSON.stringify(rows, null, indent) };
  }

  const [names = [], ...body] = rows;
  const records = body.map((cells) => Object.fromEntries(names.map((name, index) => [name, cells[index] ?? ''])));

  return { ok: true, output: JSON.stringify(records, null, indent) };
}

function flatten(value: unknown, prefix: string, into: Record<string, string>): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      flatten(item, prefix ? `${prefix}.${String(index)}` : String(index), into);
    });
  } else if (value !== null && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      flatten(nested, prefix ? `${prefix}.${key}` : key, into);
    }
  } else {
    into[prefix] = typeof value === 'string' ? value : value === null ? '' : JSON.stringify(value);
  }
}

export function jsonToCsv(input: string, delimiter: string): ConvertResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  let data: unknown;

  try {
    data = JSON.parse(input);
  } catch (error) {
    return fail(error);
  }

  const list: unknown[] = Array.isArray(data) ? (data as unknown[]) : [data];
  const records = list.map((item) => {
    const flat: Record<string, string> = {};

    flatten(item, '', flat);

    return flat;
  });
  const columns = [...new Set(records.flatMap((record) => Object.keys(record)))];
  const lines = [
    columns.map((column) => escapeCsv(column, delimiter)).join(delimiter),
    ...records.map((record) => columns.map((column) => escapeCsv(record[column] ?? '', delimiter)).join(delimiter)),
  ];

  return { ok: true, output: lines.join('\n') };
}
