import { digitsOf, onlyDigits, pick, randomDigits, weightedSum } from '_features/Tools/Kit/random';

/** Federative unit codes used in digits 9–10 of the voter registration. */
export const voterUnits: Readonly<Record<string, string>> = {
  SP: '01',
  MG: '02',
  RJ: '03',
  RS: '04',
  BA: '05',
  PR: '06',
  CE: '07',
  PE: '08',
  SC: '09',
  GO: '10',
  MA: '11',
  PB: '12',
  PA: '13',
  ES: '14',
  PI: '15',
  RN: '16',
  AL: '17',
  MT: '18',
  MS: '19',
  DF: '20',
  SE: '21',
  AM: '22',
  RO: '23',
  AC: '24',
  AP: '25',
  RR: '26',
  TO: '27',
  ZZ: '28',
};

function reduce(sum: number, unit: string): number {
  const remainder = sum % 11;

  if (remainder === 10) {
    return 0;
  }

  return remainder === 0 && (unit === '01' || unit === '02') ? 1 : remainder;
}

function checkDigits(sequence: readonly number[], unit: string): [number, number] {
  const first = reduce(weightedSum(sequence, [2, 3, 4, 5, 6, 7, 8, 9]), unit);
  const unitDigits = digitsOf(unit);
  const second = reduce(weightedSum([...unitDigits, first], [7, 8, 9]), unit);

  return [first, second];
}

export function generateVoterId(options: { uf?: string } = {}): string {
  const sequence = randomDigits(8);
  const uf = options.uf && options.uf in voterUnits ? options.uf : pick(Object.keys(voterUnits));
  const unit = voterUnits[uf] ?? '01';

  return `${sequence.join('')}${unit}${checkDigits(sequence, unit).join('')}`;
}

export function isValidVoterId(value: string): boolean {
  const digits = onlyDigits(value);

  if (digits.length !== 12) {
    return false;
  }

  const unit = digits.slice(8, 10);
  const code = Number(unit);

  if (code < 1 || code > 28) {
    return false;
  }

  const [first, second] = checkDigits(digitsOf(digits.slice(0, 8)), unit);

  return first === Number(digits[10]) && second === Number(digits[11]);
}

export function formatVoterId(value: string): string {
  return value.replace(/^(\d{4})(\d{4})(\d{4})$/, '$1 $2 $3');
}
