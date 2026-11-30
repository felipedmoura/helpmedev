import { describe, expect, it } from 'vitest';

import { claudeModels, estimateCost, findModelPrice, formatUsd } from './pricing';

describe('estimateCost', () => {
  it('prices input, output and cache tokens', () => {
    const price = findModelPrice('claude-sonnet-5-5');

    expect(
      estimateCost({ inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 1_000_000 }, price),
    ).toBeCloseTo(2 + 1 + 0.1);
  });

  it('falls back to the documented cache ratios', () => {
    const price = { id: 'm', label: 'M', inputPerMTok: 10, outputPerMTok: 0 };

    expect(
      estimateCost({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 1_000_000, cacheWriteTokens: 1_000_000 }, price),
    ).toBeCloseTo(1 + 12.5);
  });

  it('returns null for unknown models', () => {
    expect(estimateCost({ inputTokens: 1, outputTokens: 1 }, findModelPrice('gpt-unknown'))).toBeNull();
  });

  it('lists unique model ids', () => {
    expect(new Set(claudeModels.map((model) => model.id)).size).toBe(claudeModels.length);
  });
});

describe('formatUsd', () => {
  it('keeps sub-cent precision', () => {
    expect(formatUsd(12.345)).toBe('$12.35');
    expect(formatUsd(0.0123)).toBe('$0.0123');
    expect(formatUsd(0.000042)).toBe('$0.000042');
  });
});
