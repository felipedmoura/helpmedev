import { decodeBase64, encodeBase64 } from '_features/Tools/Base64Codec/base64';

describe('encodeBase64', () => {
  it('encodes UTF-8 text', () => {
    expect(encodeBase64('hello')).toBe('aGVsbG8=');
    expect(encodeBase64('olá, ñ 🚀')).toBe('b2zDoSwgw7Eg8J+agA==');
  });

  it('uses the URL-safe alphabet without padding', () => {
    expect(encodeBase64('olá, ñ 🚀', true)).toBe('b2zDoSwgw7Eg8J-agA');
  });

  it('handles inputs larger than the chunk size', () => {
    const text = 'x'.repeat(100_000);

    expect(decodeBase64(encodeBase64(text))).toEqual({ ok: true, output: text });
  });
});

describe('decodeBase64', () => {
  it('decodes standard, URL-safe, unpadded and wrapped input', () => {
    expect(decodeBase64('aGVsbG8=')).toEqual({ ok: true, output: 'hello' });
    expect(decodeBase64('aGVsbG8')).toEqual({ ok: true, output: 'hello' });
    expect(decodeBase64('b2zDoSwgw7Eg8J-agA')).toEqual({ ok: true, output: 'olá, ñ 🚀' });
    expect(decodeBase64('aGVs\nbG8=')).toEqual({ ok: true, output: 'hello' });
  });

  it('rejects malformed input', () => {
    expect(decodeBase64('***')).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeBase64('abcde')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects bytes that are not UTF-8 text', () => {
    expect(decodeBase64('/w==')).toEqual({ ok: false, reason: 'utf8' });
  });
});
