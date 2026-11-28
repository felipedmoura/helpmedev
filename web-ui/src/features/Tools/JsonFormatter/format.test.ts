import { formatJson, locateError } from '_features/Tools/JsonFormatter/format';

const pretty = { indent: '2', sortKeys: false, minify: false } as const;

describe('formatJson', () => {
  it('pretty-prints with the selected indentation', () => {
    expect(formatJson('{"a":[1,2]}', pretty)).toEqual({ ok: true, output: '{\n  "a": [\n    1,\n    2\n  ]\n}' });
    expect(formatJson('{"a":1}', { ...pretty, indent: 'tab' })).toEqual({ ok: true, output: '{\n\t"a": 1\n}' });
  });

  it('minifies', () => {
    expect(formatJson('{ "a" : [ 1 , 2 ] }', { ...pretty, minify: true })).toEqual({ ok: true, output: '{"a":[1,2]}' });
  });

  it('sorts keys recursively without touching arrays', () => {
    const result = formatJson('{"b":{"d":1,"c":2},"a":[{"z":1,"y":2}]}', { ...pretty, sortKeys: true, minify: true });

    expect(result).toEqual({ ok: true, output: '{"a":[{"y":2,"z":1}],"b":{"c":2,"d":1}}' });
  });

  it('keeps numbers exactly as written', () => {
    const result = formatJson('{"big":12345678901234567890,"price":1.10}', { ...pretty, sortKeys: true, minify: true });

    expect(result).toEqual({ ok: true, output: '{"big":12345678901234567890,"price":1.10}' });
  });

  it('reports the error position', () => {
    const result = formatJson('{\n  "a": 1,\n}', pretty);

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ line: 3, column: 1 });
  });
});

describe('locateError', () => {
  it('understands "line/column" and "position" messages', () => {
    expect(locateError('', 'JSON.parse: bad at line 2 column 5 of the JSON data')).toEqual({ line: 2, column: 5 });
    expect(locateError('{\n "a"x', 'Unexpected token x in JSON at position 6')).toEqual({ line: 2, column: 5 });
    expect(locateError('', 'Something else')).toEqual({});
  });
});
