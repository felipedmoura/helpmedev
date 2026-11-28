import { decodeJwt, tokenStatus } from '_features/Tools/JwtDecoder/jwt';
import { encodeBase64 } from '_utils/base64';

const segment = (value: unknown) => encodeBase64(JSON.stringify(value), true);
const token = (header: unknown, payload: unknown, signature = 'c2ln') =>
  `${segment(header)}.${segment(payload)}.${signature}`;

describe('decodeJwt', () => {
  it('decodes header, payload and time claims', () => {
    const result = decodeJwt(token({ alg: 'HS256', typ: 'JWT' }, { sub: 'olá', exp: 2000, iat: 1000, nbf: 'x' }));

    expect(result).toEqual({
      ok: true,
      header: { alg: 'HS256', typ: 'JWT' },
      payload: { sub: 'olá', exp: 2000, iat: 1000, nbf: 'x' },
      signature: 'c2ln',
      timeClaims: [
        { claim: 'exp', seconds: 2000 },
        { claim: 'iat', seconds: 1000 },
      ],
    });
  });

  it('accepts a Bearer prefix and an empty signature (alg none)', () => {
    expect(decodeJwt(`Bearer ${token({ alg: 'none' }, { a: 1 }, '')}`)).toMatchObject({ ok: true, signature: '' });
  });

  it('reports which part is broken', () => {
    expect(decodeJwt('abc')).toEqual({ ok: false, reason: 'format' });
    expect(decodeJwt(`!!.${segment({})}.x`)).toEqual({ ok: false, reason: 'header' });
    expect(decodeJwt(`${segment([1])}.${segment({})}.x`)).toEqual({ ok: false, reason: 'header' });
    expect(decodeJwt(`${segment({ alg: 'HS256' })}.bm90IGpzb24.x`)).toEqual({ ok: false, reason: 'payload' });
  });
});

describe('tokenStatus', () => {
  const claims = [
    { claim: 'nbf', seconds: 100 },
    { claim: 'exp', seconds: 200 },
  ] as const;

  it('evaluates exp and nbf', () => {
    expect(tokenStatus([...claims], 50_000)).toBe('notYetValid');
    expect(tokenStatus([...claims], 150_000)).toBe('valid');
    expect(tokenStatus([...claims], 200_000)).toBe('expired');
    expect(tokenStatus([], 0)).toBe('valid');
  });
});
