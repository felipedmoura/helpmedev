import { onlyDigits, randomBetween } from '_features/Tools/Kit/random';

/** Prefix (first five digits) ranges per UF. */
export const cepRanges: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  SP: [[1000, 19999]],
  RJ: [[20000, 28999]],
  ES: [[29000, 29999]],
  MG: [[30000, 39999]],
  BA: [[40000, 48999]],
  SE: [[49000, 49999]],
  PE: [[50000, 56999]],
  AL: [[57000, 57999]],
  PB: [[58000, 58999]],
  RN: [[59000, 59999]],
  CE: [[60000, 63999]],
  PI: [[64000, 64999]],
  MA: [[65000, 65999]],
  PA: [[66000, 68899]],
  AP: [[68900, 68999]],
  AM: [
    [69000, 69299],
    [69400, 69899],
  ],
  RR: [[69300, 69399]],
  AC: [[69900, 69999]],
  DF: [
    [70000, 72799],
    [73000, 73699],
  ],
  GO: [
    [72800, 72999],
    [73700, 76799],
  ],
  RO: [[76800, 76999]],
  TO: [[77000, 77999]],
  MT: [[78000, 78899]],
  MS: [[79000, 79999]],
  PR: [[80000, 87999]],
  SC: [[88000, 89999]],
  RS: [[90000, 99999]],
};

export function formatCep(value: string): string {
  return value.replace(/^(\d{5})(\d{3})$/, '$1-$2');
}

export function generateCep(options: { formatted?: boolean; uf?: string } = {}): string {
  const ufs = Object.keys(cepRanges);
  const uf = options.uf && options.uf in cepRanges ? options.uf : (ufs[randomBetween(0, ufs.length - 1)] ?? 'SP');
  const ranges = cepRanges[uf] ?? [];
  const [min, max] = ranges[randomBetween(0, ranges.length - 1)] ?? [1000, 19999];
  const cep = `${String(randomBetween(min, max)).padStart(5, '0')}${String(randomBetween(0, 999)).padStart(3, '0')}`;

  return options.formatted ? formatCep(cep) : cep;
}

/** UF whose range contains the CEP, or undefined for an out-of-range (still well-formed) value. */
export function ufOfCep(value: string): string | undefined {
  const digits = onlyDigits(value);

  if (digits.length !== 8) {
    return undefined;
  }

  const prefix = Number(digits.slice(0, 5));

  return Object.entries(cepRanges).find(([, ranges]) =>
    ranges.some(([min, max]) => prefix >= min && prefix <= max),
  )?.[0];
}
