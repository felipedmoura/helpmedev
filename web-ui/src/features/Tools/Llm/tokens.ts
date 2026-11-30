import { claudeModels, estimateCost, type ModelPrice } from '_utils/llm/pricing';

/**
 * Offline token estimate. Claude's tokenizer is not public, so this is a heuristic calibrated on typical text:
 * about 3.6 characters per token for Latin script and code, about one token per CJK character. The range is
 * deliberately wide (newer Claude tokenizers use up to ~35% more tokens than older ones). For exact numbers, count
 * with the API.
 */
export interface TokenEstimate {
  characters: number;
  words: number;
  lines: number;
  estimate: number;
  low: number;
  high: number;
}

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/gu;

export function estimateTokens(text: string): TokenEstimate {
  const characters = Array.from(text).length;
  const cjk = text.match(CJK)?.length ?? 0;
  const estimate = text.trim() === '' ? 0 : Math.max(1, Math.round((characters - cjk) / 3.6 + cjk));

  return {
    characters,
    words: text.trim() === '' ? 0 : text.trim().split(/\s+/u).length,
    lines: text === '' ? 0 : text.split('\n').length,
    estimate,
    low: Math.floor(estimate * 0.75),
    high: Math.ceil(estimate * 1.35),
  };
}

export interface CostRow {
  model: ModelPrice;
  input: number;
  output: number;
  total: number;
}

/** Cost of sending `inputTokens` and receiving `outputTokens` with each Claude model (list prices, no caching). */
export function costTable(
  inputTokens: number,
  outputTokens: number,
  models: readonly ModelPrice[] = claudeModels,
): CostRow[] {
  return models.map((model) => {
    const input = estimateCost({ inputTokens, outputTokens: 0 }, model) ?? 0;
    const output = estimateCost({ inputTokens: 0, outputTokens }, model) ?? 0;

    return { model, input, output, total: input + output };
  });
}
