import { digitsOf, pick, randomDigits, weightedSum } from '_features/Tools/Kit/random';

/** São Paulo state format: 8 digits + a check digit (0–9 or X). */
function checkDigit(digits: readonly number[]): string {
  const dv = 11 - (weightedSum(digits, [2, 3, 4, 5, 6, 7, 8, 9]) % 11);

  if (dv === 10) {
    return 'X';
  }

  return String(dv === 11 ? 0 : dv);
}

export function formatRg(value: string): string {
  return value.replace(/^(\w{2})(\w{3})(\w{3})(\w)$/, '$1.$2.$3-$4');
}

export function generateRg(options: { formatted?: boolean } = {}): string {
  const base = randomDigits(8);
  const rg = `${base.join('')}${checkDigit(base)}`;

  return options.formatted ? formatRg(rg) : rg;
}

export function normalizeRg(value: string): string {
  return value.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidRg(value: string): boolean {
  const rg = normalizeRg(value);

  return /^\d{8}[0-9X]$/.test(rg) && checkDigit(digitsOf(rg.slice(0, 8))) === rg[8];
}

export const rgIssuers = ['SSP', 'SESP', 'DETRAN', 'IFP', 'PC'] as const;

export function randomIssuer(): string {
  return pick(rgIssuers);
}
