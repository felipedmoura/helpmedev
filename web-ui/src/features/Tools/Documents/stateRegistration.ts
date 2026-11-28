import { digitsOf, onlyDigits, randomDigits, weightedSum } from '_features/Tools/Kit/random';

/**
 * Inscrição Estadual (ICMS state registration). Every state has its own layout and check-digit rules; this module
 * covers the common ones. Each spec turns the base digits into the complete number, and validation re-derives it.
 */
interface StateSpec {
  length: number;
  /** Fixed leading digits ("24", "07"…), when the state requires them. */
  prefix?: string;
  /** Digits to randomise (length minus prefix minus check digits). */
  baseLength: number;
  complete: (base: readonly number[]) => string | null;
}

/** Digit → weights counting down from `start` to 2 (e.g. 9,8,…,2). */
const descending = (count: number, start = count + 1): number[] =>
  Array.from({ length: count }, (_, index) => start - index);

/** Modulo 11 check digit: remainders 0 and 1 give 0, otherwise 11 − remainder. */
const mod11 = (sum: number): number => (sum % 11 < 2 ? 0 : 11 - (sum % 11));

const single =
  (weights: readonly number[], dvRule: (sum: number) => number, prefix = '') =>
  (base: readonly number[]): string =>
    `${prefix}${base.join('')}${String(dvRule(weightedSum([...digitsOf(prefix), ...base], weights)))}`;

const specs: Readonly<Record<string, StateSpec>> = {
  AC: {
    length: 13,
    prefix: '01',
    baseLength: 9,
    complete: (base) => {
      const head = [0, 1, ...base];
      const first = mod11(weightedSum(head, [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
      const second = mod11(weightedSum([...head, first], [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));

      return `${head.join('')}${String(first)}${String(second)}`;
    },
  },
  AL: {
    length: 9,
    prefix: '24',
    baseLength: 6,
    complete: (base) => {
      const head = [2, 4, ...base];
      const product = weightedSum(head, descending(8, 9)) * 10;
      const dv = product % 11;

      return `${head.join('')}${String(dv === 10 ? 0 : dv)}`;
    },
  },
  AM: {
    length: 9,
    baseLength: 8,
    complete: (base) => {
      const sum = weightedSum(base, descending(8, 9));
      const dv = sum < 11 ? 11 - sum : mod11(sum);

      return `${base.join('')}${String(dv)}`;
    },
  },
  AP: {
    length: 9,
    prefix: '03',
    baseLength: 6,
    complete: (base) => {
      const head = [0, 3, ...base];
      const n = Number(head.join(''));
      const [p, d] = n < 3017000 ? [5, 0] : n <= 3019022 ? [9, 1] : [0, 0];
      const dv = 11 - ((p + weightedSum(head, descending(8, 9))) % 11);

      return `${head.join('')}${String(dv === 10 ? 0 : dv === 11 ? d : dv)}`;
    },
  },
  BA: {
    length: 9,
    baseLength: 7,
    complete: (base) => {
      // The modulus depends on the second digit: 0–5 and 8 use 10; 6, 7 and 9 use 11.
      const mod = [6, 7, 9].includes(base[1] ?? 0) ? 11 : 10;
      const reduce = (sum: number) => {
        const remainder = sum % mod;

        return remainder === 0 || (mod === 11 && remainder === 1) ? 0 : mod - remainder;
      };
      const second = reduce(weightedSum(base, descending(7, 8)));
      const first = reduce(weightedSum([...base, second], descending(8, 9)));

      return `${base.join('')}${String(first)}${String(second)}`;
    },
  },
  CE: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  DF: {
    length: 13,
    prefix: '07',
    baseLength: 9,
    complete: (base) => {
      const head = [0, 7, ...base];
      const first = mod11(weightedSum(head, [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
      const second = mod11(weightedSum([...head, first], [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));

      return `${head.join('')}${String(first)}${String(second)}`;
    },
  },
  ES: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  GO: {
    length: 9,
    baseLength: 8,
    complete: (base) => {
      if (!['10', '11', '15'].includes(`${String(base[0])}${String(base[1])}`)) {
        return null;
      }

      const remainder = weightedSum(base, descending(8, 9)) % 11;
      const n = Number(base.join(''));
      const dv = remainder === 0 ? 0 : remainder === 1 ? (n >= 10103105 && n <= 10119997 ? 1 : 0) : 11 - remainder;

      return `${base.join('')}${String(dv)}`;
    },
  },
  MA: { length: 9, prefix: '12', baseLength: 6, complete: single(descending(8, 9), mod11, '12') },
  MG: {
    length: 13,
    baseLength: 11,
    complete: (base) => {
      // DV1: insert a 0 after the 3rd digit, weight 1,2,1,2…, add the digits of every product.
      const spaced = [...base.slice(0, 3), 0, ...base.slice(3)];
      const sum = spaced.reduce((total, digit, index) => {
        const product = digit * (index % 2 === 0 ? 1 : 2);

        return total + Math.floor(product / 10) + (product % 10);
      }, 0);
      const first = (10 - (sum % 10)) % 10;
      const eleven = [...base, first];
      const remainder = weightedSum(eleven, [3, 2, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) % 11;
      const second = remainder < 2 ? 0 : 11 - remainder;

      return `${eleven.join('')}${String(second)}`;
    },
  },
  MS: { length: 9, prefix: '28', baseLength: 6, complete: single(descending(8, 9), mod11, '28') },
  MT: { length: 11, baseLength: 10, complete: single([3, 2, 9, 8, 7, 6, 5, 4, 3, 2], mod11) },
  PA: { length: 9, prefix: '15', baseLength: 6, complete: single(descending(8, 9), mod11, '15') },
  PB: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  PE: {
    length: 9,
    baseLength: 7,
    complete: (base) => {
      const first = mod11(weightedSum(base, descending(7, 8)));
      const second = mod11(weightedSum([...base, first], descending(8, 9)));

      return `${base.join('')}${String(first)}${String(second)}`;
    },
  },
  PI: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  PR: {
    length: 10,
    baseLength: 8,
    complete: (base) => {
      const first = mod11(weightedSum(base, [3, 2, 7, 6, 5, 4, 3, 2]));
      const second = mod11(weightedSum([...base, first], [4, 3, 2, 7, 6, 5, 4, 3, 2]));

      return `${base.join('')}${String(first)}${String(second)}`;
    },
  },
  RJ: { length: 8, baseLength: 7, complete: single([2, 7, 6, 5, 4, 3, 2], mod11) },
  RN: {
    length: 9,
    prefix: '20',
    baseLength: 6,
    complete: (base) => {
      const head = [2, 0, ...base];
      const dv = (weightedSum(head, descending(8, 9)) * 10) % 11;

      return `${head.join('')}${String(dv === 10 ? 0 : dv)}`;
    },
  },
  RR: {
    length: 9,
    prefix: '24',
    baseLength: 6,
    complete: (base) => {
      const head = [2, 4, ...base];

      return `${head.join('')}${String(weightedSum(head, [1, 2, 3, 4, 5, 6, 7, 8]) % 9)}`;
    },
  },
  RS: { length: 10, baseLength: 9, complete: single([2, 9, 8, 7, 6, 5, 4, 3, 2], mod11) },
  SC: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  SE: { length: 9, baseLength: 8, complete: single(descending(8, 9), mod11) },
  SP: {
    length: 12,
    baseLength: 8,
    complete: (base) => {
      const first = (weightedSum(base, [1, 3, 4, 5, 6, 7, 8, 10]) % 11) % 10;
      const nine = [...base, first];
      const rest = randomDigits(2);
      const body = [...nine, ...rest];
      const second = (weightedSum(body, [3, 2, 10, 9, 8, 7, 6, 5, 4, 3, 2]) % 11) % 10;

      return `${body.join('')}${String(second)}`;
    },
  },
  TO: {
    length: 11,
    baseLength: 10,
    complete: (base) => {
      if (!['01', '02', '03', '99'].includes(`${String(base[2])}${String(base[3])}`)) {
        return null;
      }

      const weighted = [...base.slice(0, 2), ...base.slice(4)];

      return `${base.join('')}${String(mod11(weightedSum(weighted, descending(8, 9))))}`;
    },
  },
};

export const stateRegistrationUfs = Object.keys(specs);

export function formatStateRegistration(uf: string, value: string): string {
  switch (uf) {
    case 'SP':
      return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, '$1.$2.$3.$4');
    case 'MG':
      return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{4})$/, '$1.$2.$3/$4');
    case 'RJ':
      return value.replace(/^(\d{2})(\d{3})(\d{2})(\d)$/, '$1.$2.$3-$4');
    case 'PR':
      return value.replace(/^(\d{8})(\d{2})$/, '$1-$2');
    case 'RS':
      return value.replace(/^(\d{3})(\d{7})$/, '$1/$2');
    case 'SC':
      return value.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1.$2.$3');
    case 'DF':
      return value.replace(/^(\d{11})(\d{2})$/, '$1-$2');
    default:
      return value;
  }
}

export function generateStateRegistration(uf: string, options: { formatted?: boolean } = {}): string {
  const spec = specs[uf];

  if (!spec) {
    throw new Error(`Unsupported UF: ${uf}`);
  }

  for (;;) {
    const base = randomDigits(spec.baseLength);
    const number = spec.complete(base);

    if (number && number.length === spec.length && isValidStateRegistration(uf, number)) {
      return options.formatted ? formatStateRegistration(uf, number) : number;
    }
  }
}

export function isValidStateRegistration(uf: string, value: string): boolean {
  const spec = specs[uf];
  const digits = onlyDigits(value);

  if (!spec || digits.length !== spec.length || (spec.prefix && !digits.startsWith(spec.prefix))) {
    return false;
  }

  if (uf === 'SP') {
    const first = (weightedSum(digitsOf(digits.slice(0, 8)), [1, 3, 4, 5, 6, 7, 8, 10]) % 11) % 10;
    const second = (weightedSum(digitsOf(digits.slice(0, 11)), [3, 2, 10, 9, 8, 7, 6, 5, 4, 3, 2]) % 11) % 10;

    return first === Number(digits[8]) && second === Number(digits[11]);
  }

  // Every other UF is the base digits followed by derived check digits.
  const base = digitsOf(digits.slice(spec.prefix?.length ?? 0, (spec.prefix?.length ?? 0) + spec.baseLength));
  const rebuilt = spec.complete(base);

  return rebuilt === digits;
}
