import { allEqual, digitsOf, onlyDigits, randomDigits, weightedSum } from '_features/Tools/Kit/random';

const WEIGHTS = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function checkDigit(digits: readonly number[]): number {
  const remainder = (weightedSum(digits, WEIGHTS) * 10) % 11;

  return remainder === 10 ? 0 : remainder;
}

export function generateRenavam(): string {
  const base = randomDigits(10);

  return [...base, checkDigit(base)].join('');
}

/** Accepts the legacy 9-digit format by left-padding it with two zeros. */
export function isValidRenavam(value: string): boolean {
  const raw = onlyDigits(value);
  const digits = raw.length === 9 ? `00${raw}` : raw;

  return digits.length === 11 && !allEqual(digits) && checkDigit(digitsOf(digits).slice(0, 10)) === Number(digits[10]);
}
