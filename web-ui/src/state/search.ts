/**
 * Preferences of the tool search (ADR 0026). Semantic search is opt-in: it needs a download of about 150 MB, so it stays
 * off until the person turns it on. Pure functions; React wiring lives in `useSearchSettings.ts`.
 */
export const searchSettingsStorageKey = 'helpmedev.search.v1';

export interface SearchSettings {
  /** Rank with the in-browser language model besides keyword relevance. */
  semantic: boolean;
}

export const defaultSearchSettings: SearchSettings = { semantic: false };

/** Stored data is untrusted: anything unexpected falls back to the defaults. */
export function parseSearchSettings(raw: string | null): SearchSettings {
  if (!raw) {
    return defaultSearchSettings;
  }

  try {
    const value: unknown = JSON.parse(raw);

    if (typeof value !== 'object' || value === null) {
      return defaultSearchSettings;
    }

    const { semantic } = value as Partial<Record<keyof SearchSettings, unknown>>;

    return { semantic: typeof semantic === 'boolean' ? semantic : defaultSearchSettings.semantic };
  } catch {
    return defaultSearchSettings;
  }
}
