import { useCallback, useSyncExternalStore } from 'react';

import {
  defaultSearchSettings,
  parseSearchSettings,
  searchSettingsStorageKey,
  type SearchSettings,
} from '_state/search';

const CHANGE_EVENT = 'helpmedev:search';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);

  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const read = (): string => {
  try {
    return localStorage.getItem(searchSettingsStorageKey) ?? '';
  } catch {
    return '';
  }
};

/** Search preferences for this browser. Only stored once changed, so the defaults leave no trace. */
export function useSearchSettings() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  const settings = raw ? parseSearchSettings(raw) : defaultSearchSettings;

  const update = useCallback((patch: Partial<SearchSettings>) => {
    try {
      localStorage.setItem(
        searchSettingsStorageKey,
        JSON.stringify({ ...parseSearchSettings(read() || null), ...patch }),
      );
    } catch {
      // Blocked storage: the preference applies to nothing persistent, so there is nothing to save.
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { settings, update };
}
