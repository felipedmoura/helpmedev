import { Validator, type OutputUnit } from '@cfworker/json-schema';

export type Schema = Record<string, unknown>;

export interface GenerateOptions {
  /** Mark every property seen in all samples as required. */
  required: boolean;
  /** Detect string formats (date-time, date, email, uri, uuid). */
  formats: boolean;
}

const FORMATS: [string, RegExp][] = [
  ['date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['uri', /^[a-z][a-z0-9+.-]*:\/\/\S+$/i],
];

function schemaOf(value: unknown, options: GenerateOptions): Schema {
  if (value === null) {
    return { type: 'null' };
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => schemaOf(item, options));

    return { type: 'array', items: items.length ? items.reduce((a, b) => merge(a, b, options)) : {} };
  }

  switch (typeof value) {
    case 'boolean':
      return { type: 'boolean' };
    case 'number':
      return { type: Number.isInteger(value) ? 'integer' : 'number' };
    case 'string': {
      const format = options.formats ? FORMATS.find(([, pattern]) => pattern.test(value))?.[0] : undefined;

      return format ? { type: 'string', format } : { type: 'string' };
    }
    case 'object': {
      const entries = Object.entries(value as Record<string, unknown>);

      return {
        type: 'object',
        properties: Object.fromEntries(entries.map(([key, item]) => [key, schemaOf(item, options)])),
        ...(options.required && entries.length > 0 && { required: entries.map(([key]) => key) }),
      };
    }
    default:
      return {};
  }
}

const typesOf = (schema: Schema): string[] =>
  Array.isArray(schema.type) ? (schema.type as string[]) : typeof schema.type === 'string' ? [schema.type] : [];

/** Joins two observed schemas: objects merge properties (required = seen in both), other mixes become type unions. */
function merge(a: Schema, b: Schema, options: GenerateOptions): Schema {
  const ta = typesOf(a);
  const tb = typesOf(b);

  if (ta.length === 1 && tb.length === 1 && ta[0] === tb[0]) {
    if (ta[0] === 'object') {
      const pa = (a.properties ?? {}) as Record<string, Schema>;
      const pb = (b.properties ?? {}) as Record<string, Schema>;
      const keys = [...new Set([...Object.keys(pa), ...Object.keys(pb)])];
      const required = options.required
        ? ((a.required ?? []) as string[]).filter((key) => ((b.required ?? []) as string[]).includes(key))
        : [];

      return {
        type: 'object',
        properties: Object.fromEntries(
          keys.map((key) => [key, pa[key] && pb[key] ? merge(pa[key], pb[key], options) : (pa[key] ?? pb[key] ?? {})]),
        ),
        ...(required.length > 0 && { required }),
      };
    }
    if (ta[0] === 'array') {
      return { type: 'array', items: merge((a.items ?? {}) as Schema, (b.items ?? {}) as Schema, options) };
    }
    if (ta[0] === 'string' && a.format !== b.format) {
      return { type: 'string' };
    }

    return a;
  }
  if (Object.keys(a).length === 0) {
    return b;
  }
  if (Object.keys(b).length === 0) {
    return a;
  }

  const numeric = (types: string[]) =>
    types.map((type) => (type === 'integer' && [...ta, ...tb].includes('number') ? 'number' : type));
  const scalar = (types: string[]) => types.every((type) => type !== 'object' && type !== 'array');

  if (scalar(ta) && scalar(tb) && ta.length && tb.length) {
    const types = [...new Set(numeric([...ta, ...tb]))];
    const base = { ...(ta.includes('null') ? b : a) };

    delete base.type;
    // A format only makes sense when the non-null type is a string.
    if (types.filter((type) => type !== 'null').join() !== 'string') {
      delete base.format;
    }

    return { type: types.length === 1 ? types[0] : types, ...base };
  }

  const nullable = ta.includes('null') || tb.includes('null');
  const complex = ta.includes('null') ? b : tb.includes('null') ? a : undefined;

  if (nullable && complex) {
    return { anyOf: [complex, { type: 'null' }] };
  }

  return { anyOf: [a, b] };
}

export type GenerateResult = { ok: true; schema: Schema } | { ok: false; error: string };

export function generateSchema(json: string, options: GenerateOptions, title?: string): GenerateResult {
  let value: unknown;

  try {
    value = JSON.parse(json);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  return {
    ok: true,
    schema: {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      ...(title && { title }),
      ...schemaOf(value, options),
    },
  };
}

export interface SchemaError {
  /** JSONPath-like location in the data, e.g. "$.items[0].price". */
  path: string;
  keyword: string;
  message: string;
}

export type ValidateResult =
  { ok: true; valid: boolean; errors: SchemaError[] } | { ok: false; which: 'schema' | 'data'; message: string };

/** "#/items/0/price" → "$.items[0].price". */
export function toPath(pointer: string): string {
  const parts = pointer
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((part) => decodeURIComponent(part.replace(/~1/g, '/').replace(/~0/g, '~')));

  return parts.reduce(
    (path, part) =>
      /^\d+$/.test(part)
        ? `${path}[${part}]`
        : /^[A-Za-z_$][\w$]*$/.test(part)
          ? `${path}.${part}`
          : `${path}[${JSON.stringify(part)}]`,
    '$',
  );
}

/** Keywords that only say "a child failed": the child's own error is more useful. */
const WRAPPERS = new Set([
  'properties',
  'items',
  'prefixItems',
  'additionalProperties',
  'allOf',
  '$ref',
  'unevaluatedProperties',
  'contains',
  'dependentSchemas',
]);

export function validateJson(schemaText: string, dataText: string): ValidateResult {
  let schema: unknown;
  let data: unknown;

  try {
    schema = JSON.parse(schemaText);
  } catch (error) {
    return { ok: false, which: 'schema', message: error instanceof Error ? error.message : String(error) };
  }
  try {
    data = JSON.parse(dataText);
  } catch (error) {
    return { ok: false, which: 'data', message: error instanceof Error ? error.message : String(error) };
  }
  if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
    return { ok: false, which: 'schema', message: 'A schema must be a JSON object.' };
  }

  try {
    const result = new Validator(schema, '2020-12', false).validate(data);
    const leaves = result.errors.filter((error: OutputUnit) => !WRAPPERS.has(error.keyword));
    const unique = new Map<string, SchemaError>();

    for (const error of leaves.length ? leaves : result.errors) {
      const item = { path: toPath(error.instanceLocation), keyword: error.keyword, message: error.error };

      unique.set(`${item.path}|${item.message}`, item);
    }

    return { ok: true, valid: result.valid, errors: [...unique.values()] };
  } catch (error) {
    return { ok: false, which: 'schema', message: error instanceof Error ? error.message : String(error) };
  }
}
