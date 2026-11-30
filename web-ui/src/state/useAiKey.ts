import { useCallback, useSyncExternalStore } from 'react';

import { aiKeyStorageKey, aiSettingsStorageKey, defaultAiSettings, parseAiSettings, type AiSettings } from '_state/ai';

const CHANGE_EVENT = 'helpmedev:ai';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);

  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function get(storage: () => Storage, key: string): string {
  try {
    return storage().getItem(key) ?? '';
  } catch {
    return '';
  }
}

const readKey = (): string => get(() => localStorage, aiKeyStorageKey) || get(() => sessionStorage, aiKeyStorageKey);
const readRemembered = (): boolean => get(() => localStorage, aiKeyStorageKey) !== '';
const readSettings = (): string => get(() => localStorage, aiSettingsStorageKey);

const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

/** The person's Anthropic API key, kept only in this browser. */
export function useAiKey() {
  const key = useSyncExternalStore(subscribe, readKey, () => '');
  const remembered = useSyncExternalStore(subscribe, readRemembered, () => false);

  const save = useCallback((value: string, remember: boolean) => {
    try {
      localStorage.removeItem(aiKeyStorageKey);
      sessionStorage.removeItem(aiKeyStorageKey);
      (remember ? localStorage : sessionStorage).setItem(aiKeyStorageKey, value.trim());
    } catch {
      // Blocked storage: nothing can be kept, the person will be asked again.
    }

    notify();
  }, []);

  const forget = useCallback(() => {
    try {
      localStorage.removeItem(aiKeyStorageKey);
      sessionStorage.removeItem(aiKeyStorageKey);
    } catch {
      // Nothing stored.
    }

    notify();
  }, []);

  return { key, remembered, save, forget };
}

/** Model, assistant opt-in, budget and redaction. Only stored once changed. */
export function useAiSettings() {
  const raw = useSyncExternalStore(subscribe, readSettings, () => '');
  const settings = raw ? parseAiSettings(raw) : defaultAiSettings;

  const update = useCallback((patch: Partial<AiSettings>) => {
    try {
      localStorage.setItem(
        aiSettingsStorageKey,
        JSON.stringify({ ...parseAiSettings(readSettings() || null), ...patch }),
      );
    } catch {
      // Blocked storage.
    }

    notify();
  }, []);

  return { settings, update };
}
