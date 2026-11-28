import { onlyDigits, pick, randomDigits, randomBetween } from '_features/Tools/Kit/random';

export type CertificateType = 'birth' | 'marriage' | 'death';

/** Book type digit (position 15): 1 birth, 2 marriage, 3 religious marriage, 4 death, 5–9 other books. */
const bookDigit: Record<CertificateType, readonly number[]> = {
  birth: [1],
  marriage: [2, 3],
  death: [4],
};

/** Modulo 11 with weights 2–10 repeating as 0, 1, 2… (CNJ Provimento 63/2017). */
function checkDigit(digits: string): number {
  let weight = 32 - digits.length;
  let sum = 0;

  for (const char of digits) {
    sum += Number(char) * weight;
    weight = weight >= 10 ? 0 : weight + 1;
  }

  const dv = sum % 11;

  return dv === 10 ? 1 : dv;
}

export function formatCertificate(value: string): string {
  return value.replace(/^(\d{6})(\d{2})(\d{2})(\d{4})(\d)(\d{5})(\d{3})(\d{7})(\d{2})$/, '$1 $2 $3 $4 $5 $6 $7 $8-$9');
}

export function generateCertificate(options: { type?: CertificateType; formatted?: boolean } = {}): string {
  const type = options.type ?? 'birth';
  const registry = randomDigits(6).join('');
  const year = String(randomBetween(1990, new Date().getFullYear()));
  const body = [
    registry,
    '01',
    '55',
    year,
    String(pick(bookDigit[type])),
    randomDigits(5).join(''),
    randomDigits(3).join(''),
    randomDigits(7).join(''),
  ].join('');
  const first = checkDigit(body);
  const second = checkDigit(`${body}${String(first)}`);
  const number = `${body}${String(first)}${String(second)}`;

  return options.formatted ? formatCertificate(number) : number;
}

export function isValidCertificate(value: string): boolean {
  const digits = onlyDigits(value);

  if (digits.length !== 32) {
    return false;
  }

  const first = checkDigit(digits.slice(0, 30));

  return String(first) === digits[30] && String(checkDigit(digits.slice(0, 31))) === digits[31];
}
