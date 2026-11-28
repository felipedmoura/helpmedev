import { allEqual, digitsOf, onlyDigits, randomDigits, weightedSum } from '_features/Tools/Kit/random';

const WEIGHTS = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function checkDigit(digits: readonly number[]): number {
  const dv = 11 - (weightedSum(digits, WEIGHTS) % 11);

  return dv >= 10 ? 0 : dv;
}

export function formatPis(value: string): string {
  return value.replace(/^(\d{3})(\d{5})(\d{2})(\d)$/, '$1.$2.$3-$4');
}

export function generatePis(options: { formatted?: boolean } = {}): string {
  const base = randomDigits(10);
  const pis = [...base, checkDigit(base)].join('');

  return options.formatted ? formatPis(pis) : pis;
}

export function isValidPis(value: string): boolean {
  const digits = onlyDigits(value);

  return digits.length === 11 && !allEqual(digits) && checkDigit(digitsOf(digits).slice(0, 10)) === Number(digits[10]);
}
