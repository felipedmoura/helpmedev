import { useCallback, useSyncExternalStore } from 'react';

import { agentSettingsStorageKey, defaultAgentSettings, parseAgentSettings, type AgentSettings } from '_state/agents';

const CHANGE_EVENT = 'helpmedev:agents';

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
    return localStorage.getItem(agentSettingsStorageKey) ?? '';
  } catch {
    return '';
  }
};

/** Agent permissions for this browser. Only stored once changed, so the defaults leave no trace. */
export function useAgentSettings() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  const settings = raw ? parseAgentSettings(raw) : defaultAgentSettings;

  const update = useCallback((patch: Partial<AgentSettings>) => {
    try {
      const next = { ...parseAgentSettings(read() || null), ...patch };

      localStorage.setItem(agentSettingsStorageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Blocked storage: the setting applies to nothing persistent, so there is nothing to save.
    }
  }, []);

  return { settings, update };
}
