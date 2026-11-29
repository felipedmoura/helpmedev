import { generateSchema, toPath, validateJson } from './schema';

const options = { required: true, formats: true };

describe('generateSchema', () => {
  it('infers types, formats and required fields, merging array items', () => {
    const result = generateSchema(
      JSON.stringify({
        id: 1,
        email: 'ana@example.com',
        createdAt: '2026-11-29T10:00:00Z',
        tags: ['a'],
        items: [
          { sku: 'x', price: 9.9, note: null },
          { sku: 'y', price: 10, note: 'gift' },
        ],
      }),
      options,
      'Order',
    );

    expect(result.ok && result.schema).toEqual({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: 'Order',
      type: 'object',
      properties: {
        id: { type: 'integer' },
        email: { type: 'string', format: 'email' },
        createdAt: { type: 'string', format: 'date-time' },
        tags: { type: 'array', items: { type: 'string' } },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: { sku: { type: 'string' }, price: { type: 'number' }, note: { type: ['null', 'string'] } },
            required: ['sku', 'price', 'note'],
          },
        },
      },
      required: ['id', 'email', 'createdAt', 'tags', 'items'],
    });
  });

  it('keeps only fields present in every sample as required, and can skip formats', () => {
    const result = generateSchema('[{"a":1,"b":"x"},{"a":2}]', { required: true, formats: false });

    expect(result.ok && (result.schema.items as Record<string, unknown>).required).toEqual(['a']);
    expect(generateSchema('{"d":"2026-01-01"}', { required: false, formats: false })).toMatchObject({
      ok: true,
      schema: { properties: { d: { type: 'string' } } },
    });
    expect(generateSchema('{', options).ok).toBe(false);
  });
});

describe('validateJson', () => {
  const schema = JSON.stringify({
    type: 'object',
    required: ['name', 'items'],
    properties: {
      name: { type: 'string', minLength: 2 },
      items: { type: 'array', items: { type: 'object', properties: { price: { type: 'number', minimum: 0 } } } },
    },
  });

  it('accepts valid data', () => {
    expect(validateJson(schema, '{"name":"Ana","items":[{"price":1}]}')).toEqual({ ok: true, valid: true, errors: [] });
  });

  it('reports the path and reason of each failure', () => {
    const result = validateJson(schema, '{"name":"A","items":[{"price":-1},{"price":"x"}]}');

    expect(result.ok && result.valid).toBe(false);
    expect(result.ok && result.errors.map((error) => [error.path, error.keyword])).toEqual(
      expect.arrayContaining([
        ['$.name', 'minLength'],
        ['$.items[0].price', 'minimum'],
        ['$.items[1].price', 'type'],
      ]),
    );
  });

  it('says which side is malformed', () => {
    expect(validateJson('{', '{}')).toMatchObject({ ok: false, which: 'schema' });
    expect(validateJson('{}', '{')).toMatchObject({ ok: false, which: 'data' });
    expect(validateJson('[1]', '{}')).toMatchObject({ ok: false, which: 'schema' });
  });

  it('turns JSON pointers into readable paths', () => {
    expect(toPath('#/items/0/price')).toBe('$.items[0].price');
    expect(toPath('#/a~1b/with space')).toBe('$["a/b"]["with space"]');
    expect(toPath('#')).toBe('$');
  });
});
