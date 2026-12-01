import { verifyJwt } from '_features/Tools/JwtDecoder/verify';
import { bytesToBase64, encodeBase64 } from '_utils/base64';

const b64url = (bytes: Uint8Array) => bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const segment = (value: unknown) => encodeBase64(JSON.stringify(value), true);
const subtle = globalThis.crypto.subtle;

async function sign(
  header: Record<string, unknown>,
  key: CryptoKey,
  algorithm: AlgorithmIdentifier | RsaPssParams | EcdsaParams,
) {
  const input = `${segment(header)}.${segment({ sub: '1' })}`;
  const signature = new Uint8Array(await subtle.sign(algorithm, key, new TextEncoder().encode(input)));

  return `${input}.${b64url(signature)}`;
}

const pem = async (key: CryptoKey) =>
  `-----BEGIN PUBLIC KEY-----\n${bytesToBase64(new Uint8Array(await subtle.exportKey('spki', key)))}\n-----END PUBLIC KEY-----`;

describe('verifyJwt', () => {
  it('verifies HS256 with a shared secret and rejects a wrong one', async () => {
    const key = await subtle.importKey(
      'raw',
      new TextEncoder().encode('s3cret'),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const token = await sign({ alg: 'HS256', typ: 'JWT' }, key, 'HMAC');

    expect(await verifyJwt(token, 's3cret')).toEqual({ ok: true, valid: true, alg: 'HS256' });
    expect(await verifyJwt(token, 'other')).toEqual({ ok: true, valid: false, alg: 'HS256' });
  });

  it('detects a tampered payload', async () => {
    const key = await subtle.importKey('raw', new TextEncoder().encode('k'), { name: 'HMAC', hash: 'SHA-256' }, false, [
      'sign',
    ]);
    const [h, , s] = (await sign({ alg: 'HS256' }, key, 'HMAC')).split('.');

    expect(await verifyJwt(`${h}.${segment({ sub: '2' })}.${s}`, 'k')).toMatchObject({ ok: true, valid: false });
  });

  it('verifies RS256 and PS256 with a PEM public key', async () => {
    for (const [alg, name, params] of [
      ['RS256', 'RSASSA-PKCS1-v1_5', 'RSASSA-PKCS1-v1_5'],
      ['PS256', 'RSA-PSS', { name: 'RSA-PSS', saltLength: 32 }],
    ] as const) {
      const pair = await subtle.generateKey(
        { name, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
        true,
        ['sign', 'verify'],
      );
      const token = await sign({ alg }, pair.privateKey, params);

      expect(await verifyJwt(token, await pem(pair.publicKey))).toEqual({ ok: true, valid: true, alg });
    }
  });

  it('verifies ES256 (raw r||s signature) with a JWK Set chosen by kid', async () => {
    const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const other = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = async (key: CryptoKey, kid: string) => ({ ...(await subtle.exportKey('jwk', key)), kid });
    const set = JSON.stringify({ keys: [await jwk(other.publicKey, 'b'), await jwk(pair.publicKey, 'a')] });
    const token = await sign({ alg: 'ES256', kid: 'a' }, pair.privateKey, { name: 'ECDSA', hash: 'SHA-256' });

    expect(await verifyJwt(token, set)).toEqual({ ok: true, valid: true, alg: 'ES256' });
    expect(
      await verifyJwt(
        await sign({ alg: 'ES256', kid: 'zzz' }, pair.privateKey, { name: 'ECDSA', hash: 'SHA-256' }),
        set,
      ),
    ).toEqual({
      ok: false,
      reason: 'kid',
    });
  });

  it('never uses a public key as an HMAC secret (algorithm confusion)', async () => {
    const pair = await subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    );
    const forged = `${segment({ alg: 'HS256' })}.${segment({ admin: true })}.AAAA`;

    expect(await verifyJwt(forged, await pem(pair.publicKey))).toEqual({ ok: false, reason: 'keyMismatch' });
    expect(await verifyJwt(forged, JSON.stringify({ kty: 'RSA', n: 'AQAB', e: 'AQAB' }))).toEqual({
      ok: false,
      reason: 'keyMismatch',
    });
  });

  it('explains what it cannot verify', async () => {
    expect(await verifyJwt('abc', 'k')).toEqual({ ok: false, reason: 'format' });
    expect(await verifyJwt(`${segment({ alg: 'none' })}.${segment({})}.`, 'k')).toEqual({ ok: false, reason: 'none' });
    expect(await verifyJwt(`${segment({ alg: 'EdDSA' })}.${segment({})}.x`, 'k')).toEqual({
      ok: false,
      reason: 'unsupported',
    });
    expect(await verifyJwt(`${segment({ alg: 'HS256' })}.${segment({})}.x`, '  ')).toEqual({
      ok: false,
      reason: 'noKey',
    });
    expect(await verifyJwt(`${segment({ alg: 'RS256' })}.${segment({})}.x`, 'not a key')).toEqual({
      ok: false,
      reason: 'key',
    });
  });
});
