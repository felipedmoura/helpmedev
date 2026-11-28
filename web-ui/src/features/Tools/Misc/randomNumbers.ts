import { randomBetween, randomInt, shuffle, times } from '_features/Tools/Kit/random';

export const MAX_NUMBERS = 1000;

export interface NumberOptions {
  min: number;
  max: number;
  count: number;
  decimals: number;
  unique: boolean;
}

export type NumberResult = { ok: true; values: string[] } | { ok: false; error: 'range' | 'tooMany' };

export function generateNumbers(options: NumberOptions): NumberResult {
  const { min, max, decimals, unique } = options;
  const count = Math.min(Math.max(1, Math.floor(options.count)), MAX_NUMBERS);

  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    return { ok: false, error: 'range' };
  }

  if (decimals === 0) {
    const low = Math.ceil(min);
    const high = Math.floor(max);

    if (low > high) {
      return { ok: false, error: 'range' };
    }

    if (unique) {
      if (high - low + 1 < count) {
        return { ok: false, error: 'tooMany' };
      }

      return { ok: true, values: drawUnique(low, high, count).map(String) };
    }

    return { ok: true, values: times(count, () => String(randomBetween(low, high))) };
  }

  const scale = 10 ** decimals;
  const values = times(count, () => {
    const steps = Math.round((max - min) * scale);

    return (min + randomInt(steps + 1) / scale).toFixed(decimals);
  });

  return { ok: true, values: unique ? [...new Set(values)] : values };
}

/** Draws without repetition; uses a sparse partial shuffle so huge ranges stay cheap. */
export function drawUnique(low: number, high: number, count: number): number[] {
  const size = high - low + 1;

  if (size <= 100_000) {
    return shuffle(Array.from({ length: size }, (_, index) => low + index)).slice(0, count);
  }

  const chosen = new Set<number>();

  while (chosen.size < count) {
    chosen.add(randomBetween(low, high));
  }

  return [...chosen];
}
