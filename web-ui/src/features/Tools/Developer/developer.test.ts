import { csvToJson, jsonToCsv, jsonToYaml, parseCsv, yamlToJson } from './convert';
import { escapeText } from './escape';
import { convertIdentifiers, slugify, toIdentifier } from './identifiers';
import { formatSql, formatXml } from './markup';
import { jsonToTypes } from './types';

const output = (result: { ok: boolean; output?: string; error?: string }) =>
  result.ok ? result.output : `ERR:${result.error ?? ''}`;

describe('yaml and json', () => {
  it('converts both ways', () => {
    expect(JSON.parse(output(yamlToJson('a: 1\nb:\n  - x\n  - true')) ?? '')).toEqual({ a: 1, b: ['x', true] });
    expect(output(jsonToYaml('{"a":1,"b":["x"]}'))).toBe('a: 1\nb:\n  - x\n');
  });

  it('reports errors instead of throwing', () => {
    expect(output(yamlToJson('a: [1, 2'))).toMatch(/^ERR:/);
    expect(output(jsonToYaml('{oops'))).toMatch(/^ERR:/);
  });
});

describe('csv', () => {
  it('parses quotes, escaped quotes and line breaks inside cells', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\n"multi\nline",z', ',')).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"'],
      ['multi\nline', 'z'],
    ]);
  });

  it('converts to JSON with or without a header', () => {
    expect(JSON.parse(output(csvToJson('n,a\nAda,36', ',', true)) ?? '')).toEqual([{ n: 'Ada', a: '36' }]);
    expect(JSON.parse(output(csvToJson('1;2', ';', false)) ?? '')).toEqual([['1', '2']]);
  });

  it('flattens nested JSON into dotted columns and quotes when needed', () => {
    expect(output(jsonToCsv('[{"a":{"b":1},"c":"x,y"},{"a":{"b":2},"d":null}]', ','))).toBe('a.b,c,d\n1,"x,y",\n2,,');
  });
});

describe('jsonToTypes', () => {
  const sample =
    '{"id":1,"name":"Ada","score":1.5,"tags":["a"],"owner":{"id":2},"items":[{"sku":"x","qty":1},{"sku":"y"}]}';

  it('generates TypeScript with optional fields from merged array items', () => {
    const ts = output(jsonToTypes(sample, 'typescript')) ?? '';

    expect(ts).toContain('export interface Root {');
    expect(ts).toContain('  score: number;');
    expect(ts).toContain('  tags: string[];');
    expect(ts).toContain('  items: Item[];');
    expect(ts).toContain('export interface Item {\n  sku: string;\n  qty?: number;\n}');
  });

  it('generates Zod, Go, PHP and Python', () => {
    expect(output(jsonToTypes(sample, 'zod'))).toContain('qty: z.number().int().optional(),');
    expect(output(jsonToTypes(sample, 'go'))).toContain('ID int64 `json:"id"`');
    expect(output(jsonToTypes(sample, 'go'))).toContain('Qty *int64 `json:"qty,omitempty"`');
    expect(output(jsonToTypes(sample, 'php'))).toContain('final readonly class Root');
    expect(output(jsonToTypes(sample, 'php'))).toContain('public ?int $qty = null,');
    expect(output(jsonToTypes(sample, 'python'))).toContain('class Item:\n    sku: str\n    qty: int | None = None');
  });

  it('rejects scalars and invalid JSON', () => {
    expect(output(jsonToTypes('42', 'typescript'))).toBe('ERR:rootNotObject');
    expect(output(jsonToTypes('{', 'typescript'))).toMatch(/^ERR:/);
  });
});

describe('escapeText', () => {
  it.each([
    ['html', 'a & <b> "c"', 'a &amp; &lt;b&gt; &quot;c&quot;'],
    ['javascript', "it's\n", "it\\'s\\n"],
    ['json', 'say "hi"\n', 'say \\"hi\\"\\n'],
    ['unicode', 'é', '\\u00e9'],
    ['regex', 'a.b*c', 'a\\.b\\*c'],
    ['sql', "O'Brien", "O''Brien"],
    ['csv', 'a"b', '"a""b"'],
    ['shell', "it's", "'it'\\''s'"],
  ] as const)('round-trips %s', (format, plain, escaped) => {
    expect(output(escapeText(plain, format, 'escape'))).toBe(escaped);
    expect(output(escapeText(escaped, format, 'unescape'))).toBe(plain);
  });

  it('decodes numeric and named HTML entities, leaving unknown ones', () => {
    expect(output(escapeText('&#233; &#xe9; &copy; &amp;lt;', 'html', 'unescape'))).toBe('é é &copy; &lt;');
  });
});

describe('identifiers', () => {
  it('splits mixed styles and acronyms', () => {
    expect(toIdentifier('HTTPServerError', 'snake')).toBe('http_server_error');
    expect(toIdentifier('user_account-id', 'camel')).toBe('userAccountId');
    expect(toIdentifier('my component name', 'constant')).toBe('MY_COMPONENT_NAME');
    expect(convertIdentifiers('a_b\nc-d', 'pascal')).toBe('AB\nCD');
  });

  it('slugifies with accents removed', () => {
    expect(slugify('  Olá, Mundo! É ação  ')).toBe('ola-mundo-e-acao');
    expect(slugify('A B', '_')).toBe('a_b');
  });
});

describe('formatters', () => {
  it('pretty-prints and minifies XML, and reports malformed XML', () => {
    const xml = '<?xml version="1.0"?><a x="1"><b>t &amp; u</b><c/></a>';

    expect(output(formatXml(xml, 'pretty'))).toBe(
      '<?xml version="1.0"?>\n<a x="1">\n  <b>t &amp; u</b>\n  <c />\n</a>',
    );
    expect(output(formatXml('<a>\n  <b>t</b>\n</a>', 'minify'))).toBe('<a><b>t</b></a>');
    expect(output(formatXml('<a><b></a>', 'pretty'))).toMatch(/^ERR:/);
  });

  it('formats SQL with the chosen keyword case', () => {
    expect(output(formatSql('select a from t where x=1', 'sql', true))).toBe('SELECT\n  a\nFROM\n  t\nWHERE\n  x = 1');
    expect(output(formatSql('select a from t', 'sql', false))).toContain('select');
  });
});
