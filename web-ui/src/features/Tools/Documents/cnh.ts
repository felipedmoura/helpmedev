import { allEqual, digitsOf, onlyDigits, randomDigits } from '_features/Tools/Kit/random';

/** Returns both check digits, or null when the second one would be negative (no valid CNH has that prefix). */
function checkDigits(base: readonly number[]): [number, number] | null {
  let sum = 0;

  base.forEach((digit, index) => {
    sum += digit * (9 - index);
  });

  let first = sum % 11;
  let discount = 0;

  if (first >= 10) {
    first = 0;
    discount = 2;
  }

  sum = 0;
  base.forEach((digit, index) => {
    sum += digit * (index + 1);
  });

  const raw = sum % 11;
  const second = raw >= 10 ? 0 : raw - discount;

  return second < 0 ? null : [first, second];
}

export function generateCnh(): string {
  for (;;) {
    const base = randomDigits(9);
    const dvs = allEqual(base.join('')) ? null : checkDigits(base);

    if (dvs) {
      return [...base, ...dvs].join('');
    }
  }
}

export function isValidCnh(value: string): boolean {
  const digits = onlyDigits(value);

  if (digits.length !== 11 || allEqual(digits)) {
    return false;
  }

  const numbers = digitsOf(digits);
  const dvs = checkDigits(numbers.slice(0, 9));

  return dvs !== null && dvs[0] === numbers[9] && dvs[1] === numbers[10];
}
