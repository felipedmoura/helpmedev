const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Parses `text` in `base` (2–36) as an arbitrarily large integer. Accepts a sign, `_`/space separators and 0x/0b/0o prefixes. */
export function parseInBase(text: string, base: number): bigint | null {
  let clean = text.trim().toLowerCase().replace(/[\s_]/g, '');
  let negative = false;

  if (clean.startsWith('-') || clean.startsWith('+')) {
    negative = clean.startsWith('-');
    clean = clean.slice(1);
  }

  const prefix = { 2: '0b', 8: '0o', 16: '0x' }[base];

  if (prefix && clean.startsWith(prefix)) {
    clean = clean.slice(2);
  }

  if (clean === '') {
    return null;
  }

  let value = 0n;

  for (const char of clean) {
    const digit = DIGITS.indexOf(char);

    if (digit < 0 || digit >= base) {
      return null;
    }
    value = value * BigInt(base) + BigInt(digit);
  }

  return negative ? -value : value;
}

export function toBase(value: bigint, base: number): string {
  return value.toString(base);
}

export const dataUnits = [
  { id: 'bit', bits: 1n },
  { id: 'B', bits: 8n },
  { id: 'KB', bits: 8n * 1000n },
  { id: 'MB', bits: 8n * 1000n ** 2n },
  { id: 'GB', bits: 8n * 1000n ** 3n },
  { id: 'TB', bits: 8n * 1000n ** 4n },
  { id: 'PB', bits: 8n * 1000n ** 5n },
  { id: 'KiB', bits: 8n * 1024n },
  { id: 'MiB', bits: 8n * 1024n ** 2n },
  { id: 'GiB', bits: 8n * 1024n ** 3n },
  { id: 'TiB', bits: 8n * 1024n ** 4n },
  { id: 'PiB', bits: 8n * 1024n ** 5n },
] as const;

export type DataUnit = (typeof dataUnits)[number]['id'];

const SCALE = 10n ** 18n;

/** Exact conversion of a decimal amount (up to 9 decimals) to every data unit, shown with up to 12 decimals. */
export function convertDataSize(amount: string, unit: DataUnit): Record<DataUnit, string> | null {
  const match = /^(\d+)(?:[.,](\d{1,9}))?$/.exec(amount.trim());

  if (!match) {
    return null;
  }

  const input = BigInt(match[1] ?? '0') * 10n ** 9n + BigInt((match[2] ?? '').padEnd(9, '0'));
  const bitsScaled = input * (dataUnits.find((u) => u.id === unit)?.bits ?? 1n);

  const format = (value: bigint): string => {
    const whole = value / SCALE;
    const fraction = (value % SCALE).toString().padStart(18, '0').slice(0, 12).replace(/0+$/, '');

    return fraction ? `${whole.toString()}.${fraction}` : whole.toString();
  };

  return Object.fromEntries(dataUnits.map((u) => [u.id, format((bitsScaled * 10n ** 9n) / u.bits)])) as Record<
    DataUnit,
    string
  >;
}
