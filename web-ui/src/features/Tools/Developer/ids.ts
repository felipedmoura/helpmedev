import { randomInt } from '_features/Tools/Kit/random';

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/** ULID: 48-bit millisecond timestamp + 80 random bits, Crockford Base32, lexicographically sortable. */
export function ulid(now = Date.now()): string {
  let time = '';
  let remaining = now;

  for (let index = 0; index < 10; index += 1) {
    time = (CROCKFORD_ALPHABET[remaining % 32] ?? '0') + time;
    remaining = Math.floor(remaining / 32);
  }

  let random = '';

  for (let index = 0; index < 16; index += 1) {
    random += CROCKFORD_ALPHABET[randomInt(32)] ?? '0';
  }

  return time + random;
}

export const ULID_TIME_LENGTH = 10;
export const crockfordAlphabet = CROCKFORD_ALPHABET;
export const defaultNanoAlphabet = '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** NanoID-style identifier: unbiased selection from `alphabet` using rejection sampling. */
export function nanoId(size = 21, alphabet = defaultNanoAlphabet): string {
  const symbols = [...new Set(alphabet)];

  if (symbols.length < 2 || symbols.length > 256) {
    throw new RangeError('alphabet');
  }

  const mask = 2 ** Math.ceil(Math.log2(symbols.length)) - 1;
  let id = '';

  while (id.length < size) {
    for (const byte of randomBytes(size * 2)) {
      const symbol = symbols[byte & mask];

      if (symbol !== undefined) {
        id += symbol;

        if (id.length === size) {
          break;
        }
      }
    }
  }

  return id;
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const KSUID_EPOCH = 1_400_000_000;

/** KSUID: 32-bit timestamp (seconds since 2014-05-13) + 128 random bits, 27 Base62 characters. */
export function ksuid(nowMs = Date.now()): string {
  const bytes = new Uint8Array(20);

  new DataView(bytes.buffer).setUint32(0, Math.floor(nowMs / 1000) - KSUID_EPOCH);
  bytes.set(randomBytes(16), 4);

  let value = 0n;

  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }

  let output = '';

  while (value > 0n) {
    output = (BASE62[Number(value % 62n)] ?? '0') + output;
    value /= 62n;
  }

  return output.padStart(27, '0');
}
