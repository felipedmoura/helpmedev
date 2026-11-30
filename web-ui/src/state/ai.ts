/**
 * Bring-your-own-key access to Claude from the browser (ADR 0025). Pure functions; React wiring lives in
 * `useAiKey.ts`. The key goes from this browser straight to the Anthropic API and is never sent to HelpMeDev.
 * By default it lives in sessionStorage (gone when the tab closes); "remember" moves it to localStorage.
 */
export const aiKeyStorageKey = 'helpmedev.ai.key';
export const aiSettingsStorageKey = 'helpmedev.ai.v1';

export interface AiSettings {
  /** Model id for exact token counts and the assistant. */
  model: string;
  /** The assistant may run (ADR 0027). */
  assistant: boolean;
  /** Spending ceiling per assistant session, in USD (estimated from token usage). */
  budgetUsd: number;
  /** Mask secrets and personal data before anything is sent. */
  redact: boolean;
}

export const defaultAiSettings: AiSettings = {
  model: 'claude-opus-5-5',
  assistant: false,
  budgetUsd: 0.5,
  redact: true,
};

/** Anthropic API keys start with `sk-ant-`; anything else is almost certainly a paste mistake. */
export function looksLikeAnthropicKey(value: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{20,}$/u.test(value.trim());
}

/** Stored data is untrusted: anything unexpected falls back to the defaults. */
export function parseAiSettings(raw: string | null): AiSettings {
  if (!raw) {
    return defaultAiSettings;
  }

  try {
    const value: unknown = JSON.parse(raw);

    if (typeof value !== 'object' || value === null) {
      return defaultAiSettings;
    }

    const { model, assistant, budgetUsd, redact } = value as Partial<Record<keyof AiSettings, unknown>>;

    return {
      model: typeof model === 'string' && /^[a-z0-9.-]{3,64}$/u.test(model) ? model : defaultAiSettings.model,
      assistant: typeof assistant === 'boolean' ? assistant : defaultAiSettings.assistant,
      budgetUsd:
        typeof budgetUsd === 'number' && Number.isFinite(budgetUsd) && budgetUsd > 0 && budgetUsd <= 100
          ? budgetUsd
          : defaultAiSettings.budgetUsd,
      redact: typeof redact === 'boolean' ? redact : defaultAiSettings.redact,
    };
  } catch {
    return defaultAiSettings;
  }
}
