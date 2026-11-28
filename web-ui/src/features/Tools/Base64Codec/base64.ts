export type DecodeResult = { ok: true; output: string } | { ok: false; reason: 'invalid' | 'utf8' };

const CHUNK = 0x8000;

/** Encodes text as UTF-8 then Base64 (optionally the URL-safe alphabet, unpadded). */
export function encodeBase64(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';

  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }

  const encoded = btoa(binary);

  return urlSafe ? encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : encoded;
}

/**
 * Decodes standard or URL-safe Base64 (padding optional, whitespace ignored)
 * into UTF-8 text. Binary payloads that are not valid UTF-8 are rejected.
 */
export function decodeBase64(input: string): DecodeResult {
  const normalized = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const unpadded = normalized.replace(/=+$/, '');

  if (!/^[A-Za-z0-9+/]*$/.test(unpadded) || unpadded.length % 4 === 1 || normalized.length - unpadded.length > 2) {
    return { ok: false, reason: 'invalid' };
  }

  const padded = unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, '=');

  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

  try {
    return { ok: true, output: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: 'utf8' };
  }
}
