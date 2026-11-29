import { useCallback, useSyncExternalStore } from 'react';

import {
  clearTool,
  emptyHistory,
  historyStorageKey,
  parseHistory,
  recordEntry,
  setEnabled,
  type HistoryState,
} from '_state/history';

const CHANGE_EVENT = 'helpmedev:history';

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
    return localStorage.getItem(historyStorageKey) ?? '';
  } catch {
    return '';
  }
};

function write(update: (state: HistoryState) => HistoryState): void {
  try {
    const next = update(parseHistory(read() || null));

    if (next.enabled) {
      localStorage.setItem(historyStorageKey, JSON.stringify(next));
    } else {
      localStorage.removeItem(historyStorageKey);
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Blocked or full storage: history is a convenience and must never break the page.
  }
}

/** Opt-in input history, kept in this browser only (ADR 0019). */
export function useHistory() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  const history = raw ? parseHistory(raw) : emptyHistory;

  return {
    enabled: history.enabled,
    entriesFor: (toolId: string) => history.tools[toolId] ?? [],
    setEnabled: useCallback((enabled: boolean) => {
      write((state) => setEnabled(state, enabled));
    }, []),
    record: useCallback((toolId: string, text: string) => {
      write((state) => recordEntry(state, toolId, text, Date.now()));
    }, []),
    clear: useCallback((toolId: string) => {
      write((state) => clearTool(state, toolId));
    }, []),
  };
}
