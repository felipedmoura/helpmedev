import { bytesToBase64 } from '_utils/base64';

import { md5 } from './md5';

export const hashAlgorithms = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;

export type HashAlgorithm = (typeof hashAlgorithms)[number];

export type DigestEncoding = 'hex' | 'HEX' | 'base64';

/** Web Crypto is only exposed in secure contexts (HTTPS or localhost). */
export function webCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined';
}

/**
 * Digest of `data`, or HMAC when `key` is given. Returns null for
 * combinations that are not offered (HMAC-MD5).
 */
export async function computeHash(
  algorithm: HashAlgorithm,
  data: Uint8Array<ArrayBuffer>,
  key?: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array | null> {
  if (algorithm === 'MD5') {
    return key ? null : md5(data);
  }

  if (!key) {
    return new Uint8Array(await crypto.subtle.digest(algorithm, data));
  }

  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: algorithm }, false, ['sign']);

  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, data));
}

export function encodeDigest(bytes: Uint8Array, encoding: DigestEncoding): string {
  if (encoding === 'base64') {
    return bytesToBase64(bytes);
  }

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  return encoding === 'HEX' ? hex.toUpperCase() : hex;
}
