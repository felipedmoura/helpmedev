const romanTable: readonly [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export const MAX_ROMAN = 3999;

export function toRoman(value: number): string | null {
  if (!Number.isInteger(value) || value < 1 || value > MAX_ROMAN) {
    return null;
  }

  let rest = value;
  let result = '';

  for (const [amount, symbol] of romanTable) {
    while (rest >= amount) {
      result += symbol;
      rest -= amount;
    }
  }

  return result;
}

/** Strict parser: only canonical numerals (so "IIII" and "VX" are rejected). */
export function fromRoman(text: string): number | null {
  const normalized = text.trim().toUpperCase();

  if (!/^[MDCLXVI]+$/.test(normalized)) {
    return null;
  }

  let rest = normalized;
  let total = 0;

  for (const [amount, symbol] of romanTable) {
    while (rest.startsWith(symbol)) {
      total += amount;
      rest = rest.slice(symbol.length);
    }
  }

  return rest === '' && toRoman(total) === normalized ? total : null;
}

export const MAX_FACTORIZE = 1e15;

export function primeFactors(value: number): Map<number, number> {
  const factors = new Map<number, number>();
  let rest = value;

  for (let divisor = 2; divisor * divisor <= rest; divisor += divisor === 2 ? 1 : 2) {
    while (rest % divisor === 0) {
      factors.set(divisor, (factors.get(divisor) ?? 0) + 1);
      rest /= divisor;
    }
  }

  if (rest > 1) {
    factors.set(rest, (factors.get(rest) ?? 0) + 1);
  }

  return factors;
}

export function divisorsOf(value: number): number[] {
  const small: number[] = [];
  const large: number[] = [];

  for (let divisor = 1; divisor * divisor <= value; divisor++) {
    if (value % divisor === 0) {
      small.push(divisor);

      if (divisor * divisor !== value) {
        large.unshift(value / divisor);
      }
    }
  }

  return [...small, ...large];
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);

  while (y !== 0) {
    [x, y] = [y, x % y];
  }

  return x;
}

export function lcm(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : Math.abs((a / gcd(a, b)) * b);
}

export interface EuclidStep {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
}

export function euclidSteps(a: number, b: number): EuclidStep[] {
  const steps: EuclidStep[] = [];
  let x = Math.max(Math.abs(a), Math.abs(b));
  let y = Math.min(Math.abs(a), Math.abs(b));

  while (y !== 0) {
    steps.push({ dividend: x, divisor: y, quotient: Math.floor(x / y), remainder: x % y });
    [x, y] = [y, x % y];
  }

  return steps;
}

/** Parses "1.5", "1,5" and ignores spaces; NaN when it is not a finite number. */
export function parseNumber(input: string): number {
  const text = input.trim().replace(/\s/g, '');

  if (text === '') {
    return Number.NaN;
  }

  const normalized = /,/.test(text) && !/\./.test(text) ? text.replace(',', '.') : text.replace(/,/g, '');

  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(normalized) ? Number(normalized) : Number.NaN;
}

/** Parses a list separated by commas, semicolons, spaces or new lines, keeping only integers. */
export function parseIntegers(input: string): number[] | null {
  const parts = input.split(/[\s;,]+/).filter(Boolean);
  const numbers = parts.map(Number);

  return parts.length > 0 && numbers.every(Number.isSafeInteger) ? numbers : null;
}

export function formatNumber(value: number, maxDecimals = 10): string {
  if (!Number.isFinite(value)) {
    return '—';
  }

  return Number.parseFloat(value.toFixed(maxDecimals)).toString();
}
