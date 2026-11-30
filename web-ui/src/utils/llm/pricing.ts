/**
 * List prices of Claude models in USD per million tokens, used to estimate costs locally (the token counter tool,
 * the assistant's session budget and the tool-calling benchmark). Prices change: keep `pricingAsOf` in sync with
 * https://platform.claude.com/docs/en/about-claude/pricing and never present an estimate as a bill.
 */
export const pricingAsOf = '2026-11-03';

export interface ModelPrice {
  /** Model id as sent to the API. */
  id: string;
  /** Human-readable name. */
  label: string;
  inputPerMTok: number;
  outputPerMTok: number;
  /** Cache reads; when unknown, 10% of the input price (the documented default ratio). */
  cacheReadPerMTok?: number;
  /** 5-minute cache writes; when unknown, 125% of the input price. */
  cacheWritePerMTok?: number;
}

export const claudeModels: readonly ModelPrice[] = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2 },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', inputPerMTok: 2, outputPerMTok: 10, cacheReadPerMTok: 0.1 },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', inputPerMTok: 0.1, outputPerMTok: 0.5 },
  { id: 'claude-fable-5-2', label: 'Claude Fable 5.2', inputPerMTok: 8, outputPerMTok: 40, cacheReadPerMTok: 0.2 },
];

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

export function findModelPrice(id: string, prices: readonly ModelPrice[] = claudeModels): ModelPrice | undefined {
  return prices.find((price) => price.id === id);
}

/** Estimated cost in USD, or null when the model has no known price. */
export function estimateCost(usage: TokenUsage, price: ModelPrice | undefined): number | null {
  if (!price) {
    return null;
  }

  const perToken = (perMTok: number): number => perMTok / 1_000_000;
  const cacheRead = price.cacheReadPerMTok ?? price.inputPerMTok * 0.1;
  const cacheWrite = price.cacheWritePerMTok ?? price.inputPerMTok * 1.25;

  return (
    usage.inputTokens * perToken(price.inputPerMTok) +
    usage.outputTokens * perToken(price.outputPerMTok) +
    (usage.cacheReadTokens ?? 0) * perToken(cacheRead) +
    (usage.cacheWriteTokens ?? 0) * perToken(cacheWrite)
  );
}

/** "$0.0123" style, with enough digits for sub-cent amounts. */
export function formatUsd(amount: number): string {
  const digits = amount >= 1 ? 2 : amount >= 0.01 ? 4 : 6;

  return `$${amount.toFixed(digits)}`;
}
