export type DecodeBytesResult = { ok: true; bytes: Uint8Array } | { ok: false };

export type DecodeResult = { ok: true; output: string } | { ok: false; reason: 'invalid' | 'utf8' };

const CHUNK = 0x8000;

/** Encodes text as UTF-8 then Base64 (optionally the URL-safe alphabet, unpadded). */
export function encodeBase64(text: string, urlSafe = false): string {
  const encoded = bytesToBase64(new TextEncoder().encode(text));

  return urlSafe ? encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : encoded;
}

/** Decodes standard or URL-safe Base64 (padding optional, whitespace ignored) into bytes. */
export function decodeBase64Bytes(input: string): DecodeBytesResult {
  const normalized = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const unpadded = normalized.replace(/=+$/, '');

  if (!/^[A-Za-z0-9+/]*$/.test(unpadded) || unpadded.length % 4 === 1 || normalized.length - unpadded.length > 2) {
    return { ok: false };
  }

  try {
    const binary = atob(unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, '='));

    return { ok: true, bytes: Uint8Array.from(binary, (char) => char.charCodeAt(0)) };
  } catch {
    return { ok: false };
  }
}

/** Decodes Base64 into UTF-8 text. Binary payloads that are not valid UTF-8 are rejected. */
export function decodeBase64(input: string): DecodeResult {
  const decoded = decodeBase64Bytes(input);

  if (!decoded.ok) {
    return { ok: false, reason: 'invalid' };
  }

  try {
    return { ok: true, output: new TextDecoder('utf-8', { fatal: true }).decode(decoded.bytes) };
  } catch {
    return { ok: false, reason: 'utf8' };
  }
}

/** Encodes raw bytes as standard Base64. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';

  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }

  return btoa(binary);
}
