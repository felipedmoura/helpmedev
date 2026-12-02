import { bytesToBase64, decodeBase64Bytes } from '_utils/base64';

/** Everything the certificate tools accept stays small: certificates are a few KB, bundles a few dozen KB. */
export const MAX_INPUT_BYTES = 1024 * 1024;
export const MAX_BLOCKS = 64;

export interface PemBlock {
  /** Text between BEGIN and END, e.g. CERTIFICATE, CERTIFICATE REQUEST, PRIVATE KEY. */
  label: string;
  der: Uint8Array;
  /** True for legacy OpenSSL encryption (Proc-Type headers) or ENCRYPTED PRIVATE KEY. */
  encrypted: boolean;
}

export type PemFailure = 'empty' | 'tooLarge' | 'tooMany' | 'invalid';

export type PemResult = { ok: true; blocks: PemBlock[] } | { ok: false; reason: PemFailure };

const BLOCK = /-----BEGIN ([A-Z0-9 ]{1,40})-----([\s\S]*?)-----END \1-----/g;

/** Parses every armored block in the text. A missing or malformed END line makes the block invalid, not ignored. */
export function parsePem(text: string): PemResult {
  if (text.trim() === '') {
    return { ok: false, reason: 'empty' };
  }

  if (text.length > MAX_INPUT_BYTES * 2) {
    return { ok: false, reason: 'tooLarge' };
  }

  const blocks: PemBlock[] = [];

  for (const match of text.matchAll(BLOCK)) {
    if (blocks.length >= MAX_BLOCKS) {
      return { ok: false, reason: 'tooMany' };
    }

    const [, label = '', body = ''] = match;
    const lines = body.split(/\r?\n/);
    const headerEnd = lines.findIndex((line) => line.trim() === '');
    const hasHeaders = lines.some((line) => /^[A-Za-z-]+:/.test(line.trim()));
    const encrypted = label === 'ENCRYPTED PRIVATE KEY' || /Proc-Type:\s*4,ENCRYPTED/.test(body);
    const payload = hasHeaders && headerEnd >= 0 ? lines.slice(headerEnd + 1).join('') : lines.join('');
    const decoded = decodeBase64Bytes(payload);

    if (!decoded.ok || decoded.bytes.length === 0 || decoded.bytes.length > MAX_INPUT_BYTES) {
      return { ok: false, reason: 'invalid' };
    }

    blocks.push({ label, der: decoded.bytes, encrypted });
  }

  return blocks.length > 0 ? { ok: true, blocks } : { ok: false, reason: 'invalid' };
}

/** Accepts armored PEM, bare Base64 or hexadecimal text and returns the DER bytes, or null. */
export function decodeLoose(text: string): Uint8Array | null {
  const compact = text.replace(/\s+/g, '');

  if (compact === '' || compact.length > MAX_INPUT_BYTES * 2) {
    return null;
  }

  const hex = compact.replace(/^0x/i, '').replace(/:/g, '');

  if (/^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0 && /^30/i.test(hex)) {
    return Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
  }

  const decoded = decodeBase64Bytes(compact);

  // Every structure these tools read is a DER SEQUENCE (0x30); anything else is ordinary text that happens to be Base64.
  return decoded.ok && decoded.bytes[0] === 0x30 && decoded.bytes.length <= MAX_INPUT_BYTES ? decoded.bytes : null;
}

export function toPem(label: string, der: Uint8Array): string {
  const lines = bytesToBase64(der).match(/.{1,64}/g) ?? [];

  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

export function toHex(bytes: Uint8Array, separator = ''): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(separator);
}

export function toColonHex(bytes: Uint8Array): string {
  return toHex(bytes, ':').toUpperCase();
}

/** Files are either armored text or raw DER; a leading 0x30 (SEQUENCE) with no ASCII dashes means DER. */
export function bytesToBlocks(bytes: Uint8Array): PemResult {
  if (bytes.length === 0) {
    return { ok: false, reason: 'empty' };
  }

  if (bytes.length > MAX_INPUT_BYTES) {
    return { ok: false, reason: 'tooLarge' };
  }

  if (bytes[0] === 0x30) {
    return { ok: true, blocks: [{ label: 'DER', der: bytes, encrypted: false }] };
  }

  return parsePem(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
}
