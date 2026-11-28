import { createContext, use, useMemo } from 'react';

import { findTool } from '_features/Tools/registry';
import type { ToolManifest } from '_features/Tools/types';
import { rankFrequent, rankRecent, type UsageState } from '_state/usage-rank';

export const usageStorageKey = 'helpmedev.usage.v1';

export interface UsageContextValue {
  usage: UsageState;
  /** When the usage last changed (ms). Frecency is evaluated at this instant so rendering stays pure. */
  asOf: number;
  /** Called when a tool page is opened. Repeats within a few seconds count once. */
  recordToolOpen: (toolId: string) => void;
  togglePin: (toolId: string) => void;
  clearHistory: () => void;
}

export const UsageContext = createContext<UsageContextValue | null>(null);

export function useUsage(): UsageContextValue {
  const context = use(UsageContext);

  if (!context) {
    throw new Error('useUsage must be used inside <UsageProvider>.');
  }

  return context;
}

const toManifests = (ids: string[]): ToolManifest[] =>
  ids.flatMap((id) => {
    const tool = findTool(id);

    return tool ? [tool] : [];
  });

/** Derived, display-ready lists. Adaptive areas of the UI read only from here. */
export function useToolLists({ recent = 5, frequent = 4 }: { recent?: number; frequent?: number } = {}) {
  const { usage, asOf } = useUsage();

  return useMemo(
    () => ({
      pinned: toManifests(usage.pinned),
      recent: toManifests(rankRecent(usage, recent)),
      frequent: toManifests(rankFrequent(usage, asOf, frequent)),
      hasHistory: Object.keys(usage.tools).length > 0 || usage.pinned.length > 0,
    }),
    [usage, asOf, recent, frequent],
  );
}

export function useIsPinned(toolId: string): boolean {
  return useUsage().usage.pinned.includes(toolId);
}
