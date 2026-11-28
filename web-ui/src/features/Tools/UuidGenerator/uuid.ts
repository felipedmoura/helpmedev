export type UuidVersion = 'v4' | 'v7';

export interface UuidFormat {
  uppercase: boolean;
  hyphens: boolean;
}

export const MAX_UUIDS = 500;

/**
 * Generators use crypto.getRandomValues rather than crypto.randomUUID, which
 * is unavailable outside secure contexts (e.g. a LAN IP over plain HTTP).
 */
function random(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

function toUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Writes the version nibble (byte 6) and the RFC 9562 variant bits (byte 8). */
function setVersion(bytes: Uint8Array, version: number): Uint8Array {
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | version;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  return bytes;
}

/** RFC 9562 §5.4: 122 random bits. */
export function uuidV4(bytes: Uint8Array = random(16)): string {
  const b = Uint8Array.from(bytes);

  return toUuid(setVersion(b, 0x40));
}

/** RFC 9562 §5.7: 48-bit Unix milliseconds followed by 74 random bits; sortable by creation time. */
export function uuidV7(timestamp: number = Date.now(), entropy: Uint8Array = random(10)): string {
  const b = new Uint8Array(16);
  let ms = BigInt(timestamp);

  for (let i = 5; i >= 0; i--) {
    b[i] = Number(ms & 0xffn);
    ms >>= 8n;
  }

  b.set(entropy.subarray(0, 10), 6);

  return toUuid(setVersion(b, 0x70));
}

export function generateUuids(version: UuidVersion, count: number, format: UuidFormat): string[] {
  const safeCount = Math.min(Math.max(Math.trunc(count) || 1, 1), MAX_UUIDS);

  return Array.from({ length: safeCount }, () => {
    let uuid = version === 'v7' ? uuidV7() : uuidV4();

    if (!format.hyphens) {
      uuid = uuid.replace(/-/g, '');
    }

    return format.uppercase ? uuid.toUpperCase() : uuid;
  });
}
