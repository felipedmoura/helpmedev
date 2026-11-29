import type { ObjectSchema } from './contract';
import { validateInput } from './validate';

const schema: ObjectSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 3, description: 'n' },
    mode: { type: 'string', enum: ['a', 'b'], default: 'a', description: 'm' },
    count: { type: 'integer', minimum: 1, maximum: 5, description: 'c' },
    tags: {
      type: 'array',
      items: { type: 'string', pattern: '^[a-z]+$' },
      maxItems: 2,
      uniqueItems: true,
      description: 't',
    },
    note: { type: ['string', 'null'], description: 'x' },
  },
};

describe('validateInput', () => {
  it('fills defaults without touching the caller object', () => {
    const value = { name: 'abc' };

    expect(validateInput(schema, value)).toEqual({ ok: true, value: { name: 'abc', mode: 'a' } });
    expect(value).toEqual({ name: 'abc' });
  });

  it('reports every problem with a JSON Pointer', () => {
    const result = validateInput(schema, { mode: 'z', count: 1.5, tags: ['ok', 'Bad'], extra: 1 });

    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.errors.map((error) => error.path)).toEqual([
      '/name',
      '/mode',
      '/count',
      '/tags/1',
      '/extra',
    ]);
  });

  it('counts characters, not UTF-16 units, and accepts type unions', () => {
    expect(validateInput(schema, { name: '😀😀😀', note: null })).toMatchObject({ ok: true });
    expect(validateInput(schema, { name: 'ab', note: 1 })).toMatchObject({
      ok: false,
      errors: [{ path: '/note', message: 'must be string or null, got integer' }],
    });
  });

  it('rejects non-objects, oversized arrays and duplicates', () => {
    expect(validateInput(schema, 'text')).toMatchObject({ ok: false, errors: [{ path: '' }] });
    expect(validateInput(schema, { name: 'a', tags: ['a', 'b', 'c'] })).toMatchObject({
      ok: false,
      errors: [{ path: '/tags' }],
    });
    expect(validateInput(schema, { name: 'a', tags: ['a', 'a'] })).toMatchObject({
      ok: false,
      errors: [{ path: '/tags' }],
    });
  });

  it('ignores prototype keys instead of polluting objects', () => {
    const result = validateInput(
      { ...schema, additionalProperties: true },
      JSON.parse('{"name":"a","__proto__":{"polluted":true}}'),
    );

    expect(result).toMatchObject({ ok: true });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
