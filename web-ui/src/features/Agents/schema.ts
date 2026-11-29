import type { JsonSchema, ObjectSchema } from './contract';

/** Upper bound for free text inputs: large enough for logs and plans, small enough to stay bounded in memory. */
export const MAX_TEXT = 1_000_000;

export const text = (description: string, extra: Partial<JsonSchema> = {}): JsonSchema => ({
  type: 'string',
  description,
  minLength: 1,
  maxLength: MAX_TEXT,
  ...extra,
});

export const short = (description: string, extra: Partial<JsonSchema> = {}): JsonSchema => ({
  type: 'string',
  description,
  maxLength: 1000,
  ...extra,
});

export const flag = (description: string, value = false): JsonSchema => ({
  type: 'boolean',
  description,
  default: value,
});

export const choice = <Value extends string>(
  values: readonly Value[],
  description: string,
  value?: Value,
): JsonSchema => ({
  type: 'string',
  enum: values,
  description,
  ...(value === undefined ? {} : { default: value }),
});

export const integer = (description: string, minimum: number, maximum: number, value?: number): JsonSchema => ({
  type: 'integer',
  description,
  minimum,
  maximum,
  ...(value === undefined ? {} : { default: value }),
});

export const list = (items: JsonSchema, description: string, maxItems: number, minItems = 1): JsonSchema => ({
  type: 'array',
  description,
  items,
  minItems,
  maxItems,
});

export const isoDate = (description: string): JsonSchema => ({
  type: 'string',
  description: `${description} (YYYY-MM-DD).`,
  pattern: '^\\d{4}-\\d{2}-\\d{2}$',
  maxLength: 10,
});

/** Closed object: unknown properties are rejected, so typos surface as errors instead of being ignored. */
export const input = (properties: Record<string, JsonSchema>, required: readonly string[] = []): ObjectSchema => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

/** Output schemas describe `data` of a successful call; extra fields may appear in later versions. */
export const output = (
  properties: Record<string, JsonSchema>,
  required: readonly string[] = Object.keys(properties),
): ObjectSchema => ({
  type: 'object',
  properties,
  required,
});

export const stringOut = (description: string): JsonSchema => ({ type: 'string', description });
export const anyOut = (description: string): JsonSchema => ({ description });
