import { allEqual, digitsOf, onlyDigits, randomDigits, randomInt, weightedSum } from '_features/Tools/Kit/random';

/** CPF region digit (9th digit) per fiscal region; the key is the UF. */
export const cpfRegion: Readonly<Record<string, number>> = {
  RS: 0,
  DF: 1,
  GO: 1,
  MS: 1,
  MT: 1,
  TO: 1,
  AC: 2,
  AM: 2,
  AP: 2,
  PA: 2,
  RO: 2,
  RR: 2,
  CE: 3,
  MA: 3,
  PI: 3,
  AL: 4,
  PB: 4,
  PE: 4,
  RN: 4,
  BA: 5,
  SE: 5,
  MG: 6,
  ES: 7,
  RJ: 7,
  SP: 8,
  PR: 9,
  SC: 9,
};

function checkDigit(digits: readonly number[]): number {
  const weights = Array.from({ length: digits.length }, (_, index) => digits.length + 1 - index);
  const remainder = (weightedSum(digits, weights) * 10) % 11;

  return remainder === 10 ? 0 : remainder;
}

export function formatCpf(value: string): string {
  return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

export function generateCpf(options: { formatted?: boolean; uf?: string } = {}): string {
  const base = randomDigits(9);
  const region = options.uf ? cpfRegion[options.uf] : undefined;

  if (region !== undefined) {
    base[8] = region;
  }

  if (allEqual(base.join(''))) {
    base[0] = (base[0] ?? 0) + 1;
  }

  const first = checkDigit(base);
  const second = checkDigit([...base, first]);
  const cpf = [...base, first, second].join('');

  return options.formatted ? formatCpf(cpf) : cpf;
}

export function isValidCpf(value: string): boolean {
  const digits = onlyDigits(value);

  if (digits.length !== 11 || allEqual(digits)) {
    return false;
  }

  const numbers = digitsOf(digits);
  const first = checkDigit(numbers.slice(0, 9));

  return first === numbers[9] && checkDigit(numbers.slice(0, 10)) === numbers[10];
}

export function randomUf(): string {
  const ufs = Object.keys(cpfRegion);

  return ufs[randomInt(ufs.length)] ?? 'SP';
}
