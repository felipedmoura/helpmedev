/** Uniform integer in [0, max) using crypto with rejection sampling (no modulo bias). */
export function randomInt(max: number): number {
  if (max <= 1) {
    return 0;
  }

  const range = 2 ** 32;
  const limit = range - (range % max);
  const buffer = new Uint32Array(1);

  do {
    crypto.getRandomValues(buffer);
  } while ((buffer[0] ?? 0) >= limit);

  return (buffer[0] ?? 0) % max;
}

/** Uniform integer in [min, max], both inclusive. */
export function randomBetween(min: number, max: number): number {
  return min + randomInt(max - min + 1);
}

export function randomDigits(length: number): number[] {
  return Array.from({ length }, () => randomInt(10));
}

export function pick<T>(items: readonly T[]): T {
  const item = items[randomInt(items.length)];

  if (item === undefined) {
    throw new Error('pick() needs a non-empty list.');
  }

  return item;
}

/** Fisher–Yates shuffle returning a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];

  for (let index = result.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    const current = result[index] as T;

    result[index] = result[other] as T;
    result[other] = current;
  }

  return result;
}

export function chance(percent: number): boolean {
  return randomInt(100) < percent;
}

/** Calls `produce` `count` times. */
export function times<T>(count: number, produce: (index: number) => T): T[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => produce(index));
}

export function digitsOf(value: string): number[] {
  return Array.from(value.replace(/\D/g, ''), Number);
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Sum of digit × weight, using as many weights as digits. */
export function weightedSum(digits: readonly number[], weights: readonly number[]): number {
  return digits.reduce((sum, digit, index) => sum + digit * (weights[index] ?? 0), 0);
}

export function allEqual(value: string): boolean {
  return value.length > 0 && Array.from(value).every((char) => char === value[0]);
}
