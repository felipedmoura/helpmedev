import { decodeBase64Bytes } from '_utils/base64';

export type JwtSegment = 'header' | 'payload';

export interface TimeClaim {
  claim: 'exp' | 'nbf' | 'iat';
  /** Seconds since the Unix epoch, as found in the token. */
  seconds: number;
}

export type DecodeJwtResult =
  | {
      ok: true;
      header: Record<string, unknown>;
      payload: unknown;
      signature: string;
      timeClaims: TimeClaim[];
    }
  | { ok: false; reason: 'format' | JwtSegment };

const TIME_CLAIMS = ['exp', 'nbf', 'iat'] as const;

/**
 * Decodes a JWS compact token (header.payload.signature). The signature is
 * NOT verified: verification needs the issuer's key and is out of scope.
 */
export function decodeJwt(token: string): DecodeJwtResult {
  const parts = token
    .trim()
    .replace(/^Bearer\s+/i, '')
    .split('.');

  if (parts.length !== 3 || parts.some((part, index) => index < 2 && part === '')) {
    return { ok: false, reason: 'format' };
  }

  const [headerPart = '', payloadPart = '', signature = ''] = parts;
  const header = parseSegment(headerPart);

  if (header === undefined || typeof header !== 'object' || header === null || Array.isArray(header)) {
    return { ok: false, reason: 'header' };
  }

  const payload = parseSegment(payloadPart);

  if (payload === undefined) {
    return { ok: false, reason: 'payload' };
  }

  return { ok: true, header: header as Record<string, unknown>, payload, signature, timeClaims: timeClaimsOf(payload) };
}

export type ClaimStatus = 'valid' | 'expired' | 'notYetValid';

/** Validity of the token at `now` according to exp / nbf (RFC 7519 §4.1.4-5). */
export function tokenStatus(timeClaims: TimeClaim[], now: number = Date.now()): ClaimStatus {
  const nowSeconds = now / 1000;
  const exp = timeClaims.find((claim) => claim.claim === 'exp');
  const nbf = timeClaims.find((claim) => claim.claim === 'nbf');

  if (exp && nowSeconds >= exp.seconds) {
    return 'expired';
  }
  if (nbf && nowSeconds < nbf.seconds) {
    return 'notYetValid';
  }

  return 'valid';
}

function parseSegment(segment: string): unknown {
  const decoded = decodeBase64Bytes(segment);

  if (!decoded.ok) {
    return undefined;
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decoded.bytes)) as unknown;
  } catch {
    return undefined;
  }
}

function timeClaimsOf(payload: unknown): TimeClaim[] {
  if (typeof payload !== 'object' || payload === null) {
    return [];
  }

  const claims = payload as Record<string, unknown>;

  return TIME_CLAIMS.flatMap((claim) => {
    const value = claims[claim];

    return typeof value === 'number' && Number.isFinite(value) ? [{ claim, seconds: value }] : [];
  });
}
