import type { AgentErrorDetail, JsonSchema, JsonType } from './contract';

export type ValidationResult = { ok: true; value: Record<string, unknown> } | { ok: false; errors: AgentErrorDetail[] };

const MAX_ERRORS = 20;

const typeOf = (value: unknown): string => {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? 'integer' : 'number';
  }

  return typeof value;
};

const matchesType = (value: unknown, types: JsonType | readonly JsonType[]): boolean => {
  const actual = typeOf(value);

  return (typeof types === 'string' ? [types] : types).some(
    (type) => actual === type || (type === 'number' && actual === 'integer'),
  );
};

const describeType = (types: JsonType | readonly JsonType[]): string =>
  (typeof types === 'string' ? [types] : types).map((type) => (type === 'integer' ? 'an integer' : type)).join(' or ');

const pointer = (path: string, key: string | number): string =>
  `${path}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;

/**
 * Validates `value` against the JSON Schema subset of `JsonSchema` and fills in `default`s of missing properties.
 * Untrusted input: never throws, never mutates the argument, reports every problem with its JSON Pointer.
 */
export function validateInput(schema: JsonSchema, value: unknown): ValidationResult {
  const errors: AgentErrorDetail[] = [];
  const result = walk(schema, value === undefined ? {} : value, '', errors);

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, MAX_ERRORS) };
  }

  return { ok: true, value: result as Record<string, unknown> };
}

function walk(schema: JsonSchema, value: unknown, path: string, errors: AgentErrorDetail[]): unknown {
  if (schema.type && !matchesType(value, schema.type)) {
    errors.push({ path, message: `must be ${describeType(schema.type)}, got ${typeOf(value)}` });

    return value;
  }

  if (schema.enum && !schema.enum.includes(value as string | number)) {
    errors.push({ path, message: `must be one of: ${schema.enum.join(', ')}` });
  }

  if (typeof value === 'string') {
    // JSON Schema counts code points, not UTF-16 units: a surrogate pair is one character.
    const length = value.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '_').length;

    if (schema.minLength !== undefined && length < schema.minLength) {
      errors.push({ path, message: `must have at least ${String(schema.minLength)} characters` });
    }
    if (schema.maxLength !== undefined && length > schema.maxLength) {
      errors.push({ path, message: `must have at most ${String(schema.maxLength)} characters` });
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) {
      errors.push({ path, message: `must match the pattern ${schema.pattern}` });
    }
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      errors.push({ path, message: 'must be a finite number' });
    }
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push({ path, message: `must be >= ${String(schema.minimum)}` });
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push({ path, message: `must be <= ${String(schema.maximum)}` });
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push({ path, message: `must have at least ${String(schema.minItems)} items` });
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push({ path, message: `must have at most ${String(schema.maxItems)} items` });

      return value;
    }
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) {
      errors.push({ path, message: 'must not contain duplicate items' });
    }

    const items = schema.items;

    return items ? value.map((item, index) => walk(items, item, pointer(path, index), errors)) : value;
  }

  if (typeOf(value) === 'object' && schema.properties) {
    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};

    for (const key of schema.required ?? []) {
      if (input[key] === undefined) {
        errors.push({ path: pointer(path, key), message: 'is required' });
      }
    }

    for (const [key, child] of Object.entries(input)) {
      const property = Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined;

      if (!property) {
        if (schema.additionalProperties === false) {
          errors.push({
            path: pointer(path, key),
            message: `is not a known property (expected: ${Object.keys(schema.properties).join(', ')})`,
          });
        }
        continue;
      }

      output[key] = walk(property, child, pointer(path, key), errors);
    }

    for (const [key, property] of Object.entries(schema.properties)) {
      if (output[key] === undefined && property.default !== undefined) {
        output[key] = structuredClone(property.default);
      }
    }

    return output;
  }

  return value;
}
