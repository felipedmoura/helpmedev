import { decodeBase64Bytes } from '_utils/base64';

export type VerifyFailure =
  | 'format' // not a three-part token
  | 'none' // alg "none": there is nothing to verify
  | 'unsupported' // alg missing or not one we handle
  | 'noKey' // no key given
  | 'key' // the key could not be read or does not fit the algorithm
  | 'keyMismatch' // key type does not fit alg (the classic RS256 -> HS256 confusion)
  | 'kid' // a JWK Set was given and no key matches the token's kid
  | 'unavailable'; // Web Crypto is not available (needs a secure context)

export type VerifyResult = { ok: true; valid: boolean; alg: string } | { ok: false; reason: VerifyFailure };

type Family = 'HS' | 'RS' | 'PS' | 'ES';

interface Spec {
  family: Family;
  hash: 'SHA-256' | 'SHA-384' | 'SHA-512';
  curve?: 'P-256' | 'P-384' | 'P-521';
  saltLength?: number;
}

const SPECS: Record<string, Spec> = {
  HS256: { family: 'HS', hash: 'SHA-256' },
  HS384: { family: 'HS', hash: 'SHA-384' },
  HS512: { family: 'HS', hash: 'SHA-512' },
  RS256: { family: 'RS', hash: 'SHA-256' },
  RS384: { family: 'RS', hash: 'SHA-384' },
  RS512: { family: 'RS', hash: 'SHA-512' },
  PS256: { family: 'PS', hash: 'SHA-256', saltLength: 32 },
  PS384: { family: 'PS', hash: 'SHA-384', saltLength: 48 },
  PS512: { family: 'PS', hash: 'SHA-512', saltLength: 64 },
  ES256: { family: 'ES', hash: 'SHA-256', curve: 'P-256' },
  ES384: { family: 'ES', hash: 'SHA-384', curve: 'P-384' },
  ES512: { family: 'ES', hash: 'SHA-512', curve: 'P-521' },
};

export const SUPPORTED_ALGORITHMS = Object.keys(SPECS);

const keyTypeOf: Record<Family, string> = { HS: 'oct', RS: 'RSA', PS: 'RSA', ES: 'EC' };

const textDecoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Verifies the signature of a JWS compact token entirely with Web Crypto. `key` is what the person pasted: a shared
 * secret (HS*), a PEM public key ("BEGIN PUBLIC KEY"), a JWK or a JWK Set. The algorithm always comes from the token's
 * header but must fit the key type, so a public key can never be used as an HMAC secret.
 */
export async function verifyJwt(token: string, key: string): Promise<VerifyResult> {
  const parts = token
    .trim()
    .replace(/^Bearer\s+/i, '')
    .split('.');

  if (parts.length !== 3) {
    return { ok: false, reason: 'format' };
  }

  const [headerPart = '', payloadPart = '', signaturePart = ''] = parts;
  const header = parseHeader(headerPart);

  if (!header) {
    return { ok: false, reason: 'format' };
  }

  const alg = typeof header.alg === 'string' ? header.alg : '';

  if (alg.toLowerCase() === 'none') {
    return { ok: false, reason: 'none' };
  }

  const spec = SPECS[alg];

  if (!spec) {
    return { ok: false, reason: 'unsupported' };
  }

  if (!key.trim()) {
    return { ok: false, reason: 'noKey' };
  }

  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;

  if (!subtle) {
    return { ok: false, reason: 'unavailable' };
  }

  const imported = await importKey(subtle, spec, key.trim(), typeof header.kid === 'string' ? header.kid : undefined);

  if (!('key' in imported)) {
    return { ok: false, reason: imported.reason };
  }

  const signature = decodeBase64Bytes(signaturePart);

  if (!signature.ok) {
    return { ok: true, valid: false, alg };
  }

  const data = new TextEncoder().encode(`${headerPart}.${payloadPart}`);

  try {
    const valid = await subtle.verify(algorithmOf(spec), imported.key, new Uint8Array(signature.bytes), data);

    return { ok: true, valid, alg };
  } catch {
    return { ok: true, valid: false, alg };
  }
}

function parseHeader(part: string): Record<string, unknown> | undefined {
  const decoded = decodeBase64Bytes(part);

  if (!decoded.ok) {
    return undefined;
  }

  try {
    const value = JSON.parse(textDecoder.decode(decoded.bytes)) as unknown;

    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

function algorithmOf(spec: Spec): AlgorithmIdentifier | RsaPssParams | EcdsaParams | HmacImportParams {
  switch (spec.family) {
    case 'HS':
      return 'HMAC';
    case 'RS':
      return 'RSASSA-PKCS1-v1_5';
    case 'PS':
      return { name: 'RSA-PSS', saltLength: spec.saltLength ?? 32 };
    case 'ES':
      return { name: 'ECDSA', hash: spec.hash };
  }
}

function importParams(spec: Spec): HmacImportParams | RsaHashedImportParams | EcKeyImportParams {
  switch (spec.family) {
    case 'HS':
      return { name: 'HMAC', hash: spec.hash };
    case 'RS':
      return { name: 'RSASSA-PKCS1-v1_5', hash: spec.hash };
    case 'PS':
      return { name: 'RSA-PSS', hash: spec.hash };
    case 'ES':
      return { name: 'ECDSA', namedCurve: spec.curve ?? 'P-256' };
  }
}

type Imported = { key: CryptoKey } | { reason: VerifyFailure };

async function importKey(subtle: SubtleCrypto, spec: Spec, input: string, kid: string | undefined): Promise<Imported> {
  try {
    if (input.startsWith('-----BEGIN')) {
      // PEM only ever carries asymmetric keys; using one as an HMAC secret is the algorithm-confusion attack.
      if (spec.family === 'HS') {
        return { reason: 'keyMismatch' };
      }

      return { key: await importPem(subtle, spec, input) };
    }

    if (input.startsWith('{')) {
      return await importJwk(subtle, spec, input, kid);
    }

    if (spec.family !== 'HS') {
      return { reason: 'key' };
    }

    return {
      key: await subtle.importKey('raw', new TextEncoder().encode(input), importParams(spec), false, ['verify']),
    };
  } catch {
    return { reason: 'key' };
  }
}

async function importPem(subtle: SubtleCrypto, spec: Spec, pem: string): Promise<CryptoKey> {
  const match = /^-----BEGIN PUBLIC KEY-----([^-]+)-----END PUBLIC KEY-----$/.exec(pem.trim());
  const der = match ? decodeBase64Bytes(match[1] ?? '') : null;

  if (!der?.ok) {
    throw new Error('Only SubjectPublicKeyInfo PEM ("BEGIN PUBLIC KEY") is supported.');
  }

  return subtle.importKey('spki', new Uint8Array(der.bytes), importParams(spec), false, ['verify']);
}

async function importJwk(subtle: SubtleCrypto, spec: Spec, input: string, kid: string | undefined): Promise<Imported> {
  const parsed = JSON.parse(input) as unknown;

  if (typeof parsed !== 'object' || parsed === null) {
    return { reason: 'key' };
  }

  let candidate = parsed as Record<string, unknown>;

  if (Array.isArray(candidate.keys)) {
    const keys = (candidate.keys as unknown[]).filter(
      (item): item is Record<string, unknown> => typeof item === 'object' && item !== null,
    );
    const found = kid ? keys.find((item) => item.kid === kid) : keys.length === 1 ? keys[0] : undefined;

    if (!found) {
      return { reason: 'kid' };
    }

    candidate = found;
  }

  if (candidate.kty !== keyTypeOf[spec.family]) {
    return { reason: 'keyMismatch' };
  }

  // Only the public members are used, so a pasted private key is never needed (nor retained).
  const pick = (names: string[]): JsonWebKey =>
    Object.fromEntries(
      names.filter((name) => typeof candidate[name] === 'string').map((name) => [name, candidate[name]]),
    );
  const members: Record<string, string[]> = { oct: ['k'], RSA: ['n', 'e'], EC: ['crv', 'x', 'y'] };
  const jwk: JsonWebKey = { kty: candidate.kty, ...pick(members[candidate.kty] ?? []) };

  return { key: await subtle.importKey('jwk', jwk, importParams(spec), false, ['verify']) };
}
