const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export type TotpAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512';

export function base32Decode(text: string): Uint8Array | null {
  const clean = text.replace(/[\s=-]/g, '').toUpperCase();

  if (clean === '' || /[^A-Z2-7]/.test(clean)) {
    return null;
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of clean) {
    value = (value << 5) | B32.indexOf(char);
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Uint8Array.from(bytes);
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += B32.charAt((value >>> (bits - 5)) & 31);
      bits -= 5;
    }
  }

  return bits > 0 ? output + B32.charAt((value << (5 - bits)) & 31) : output;
}

export function randomSecret(length = 20): string {
  return base32Encode(crypto.getRandomValues(new Uint8Array(length)));
}

/** RFC 4226 HOTP. */
export async function hotp(
  secret: Uint8Array<ArrayBuffer>,
  counter: number,
  digits = 6,
  algorithm: TotpAlgorithm = 'SHA-1',
): Promise<string> {
  const message = new ArrayBuffer(8);
  const view = new DataView(message);

  view.setUint32(0, Math.floor(counter / 2 ** 32));
  view.setUint32(4, counter >>> 0);

  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: algorithm }, false, ['sign']);
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 255) << 16) |
    (((hmac[offset + 2] ?? 0) & 255) << 8) |
    ((hmac[offset + 3] ?? 0) & 255);

  return String(binary % 10 ** digits).padStart(digits, '0');
}

/** RFC 6238 TOTP for the time step containing `timeMs` (shifted by `stepOffset` periods). */
export function totp(
  secret: Uint8Array<ArrayBuffer>,
  timeMs: number,
  period = 30,
  digits = 6,
  algorithm: TotpAlgorithm = 'SHA-1',
  stepOffset = 0,
): Promise<string> {
  return hotp(secret, Math.floor(timeMs / 1000 / period) + stepOffset, digits, algorithm);
}

export function otpauthUri(input: {
  secret: string;
  issuer: string;
  account: string;
  algorithm: TotpAlgorithm;
  digits: number;
  period: number;
}): string {
  const label = input.issuer ? `${input.issuer}:${input.account}` : input.account;
  const params = new URLSearchParams({
    secret: input.secret.replace(/[\s=-]/g, '').toUpperCase(),
    ...(input.issuer && { issuer: input.issuer }),
    algorithm: input.algorithm.replace('-', ''),
    digits: String(input.digits),
    period: String(input.period),
  });

  return `otpauth://totp/${encodeURIComponent(label)}?${params.toString()}`;
}
