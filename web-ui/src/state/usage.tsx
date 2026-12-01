import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { tools } from '_features/Tools/registry';
import { toolCategoryTopics } from '_state/interest-model';
import { recordActivity } from '_state/personalization';
import { UsageContext, usageStorageKey } from '_state/usage-context';
import {
  emptyUsage,
  parseUsage,
  prune,
  recordOpen,
  togglePin as togglePinned,
  type UsageState,
} from '_state/usage-rank';

const DEDUPE_MS = 5000;
const knownIds: ReadonlySet<string> = new Set(tools.map((tool) => tool.id));

function load(): UsageState {
  try {
    return prune(parseUsage(localStorage.getItem(usageStorageKey)), Date.now(), knownIds);
  } catch {
    return emptyUsage();
  }
}

function save(state: UsageState): void {
  try {
    localStorage.setItem(usageStorageKey, JSON.stringify(state));
  } catch {
    // Storage may be full or blocked; personalization is best-effort and never breaks the app.
  }
}

/**
 * Personalization data (pinned tools, which tools you open and when) kept in
 * localStorage only. It is never sent anywhere and never contains tool input.
 */
export function UsageProvider({ children }: { children: ReactNode }) {
  const [usage, setUsage] = useState(load);
  const [asOf, setAsOf] = useState(() => Date.now());
  const last = useRef({ id: '', at: 0 });

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === usageStorageKey || event.key === null) {
        setUsage(load());
        setAsOf(Date.now());
      }
    };

    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = useCallback((change: (state: UsageState) => UsageState) => {
    // Re-read first so concurrent tabs do not overwrite each other's changes.
    const next = change(load());
    save(next);
    setUsage(next);
    setAsOf(Date.now());
  }, []);

  const recordToolOpen = useCallback(
    (toolId: string) => {
      const now = Date.now();

      if (!knownIds.has(toolId) || (last.current.id === toolId && now - last.current.at < DEDUPE_MS)) {
        return;
      }

      last.current = { id: toolId, at: now };
      update((state) => recordOpen(state, toolId, now));

      // Only the tool's subject, never what was typed into it.
      const category = tools.find((tool) => tool.id === toolId)?.category;

      if (category) {
        recordActivity('tool_opened', toolCategoryTopics[category], now);
      }
    },
    [update],
  );

  const togglePin = useCallback(
    (toolId: string) => {
      update((state) => togglePinned(state, toolId));
    },
    [update],
  );

  const clearHistory = useCallback(() => {
    // Pins are the user's own choices; only the automatic history is cleared.
    update((state) => ({ ...emptyUsage(), pinned: state.pinned }));
  }, [update]);

  const value = useMemo(
    () => ({ usage, asOf, recordToolOpen, togglePin, clearHistory }),
    [usage, asOf, recordToolOpen, togglePin, clearHistory],
  );

  return <UsageContext value={value}>{children}</UsageContext>;
}
