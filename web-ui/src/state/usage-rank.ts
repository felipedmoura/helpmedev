/**
 * Pure helpers for the local usage store: day buckets, frecency and retention.
 * No I/O here so the rules stay unit-testable.
 */

export interface ToolUsage {
  /** Total opens, kept for display/debugging only; ranking uses `days`. */
  count: number;
  /** Epoch ms of the last open. */
  lastUsedAt: number;
  /** Opens per UTC day, keyed by day index (epoch ms / 86 400 000). */
  days: Record<string, number>;
}

export interface UsageState {
  version: 1;
  tools: Record<string, ToolUsage>;
  /** Tool ids in the order the user pinned them. */
  pinned: string[];
}

export const DAY_MS = 86_400_000;
/** Opens older than this stop influencing the ranking and are deleted. */
export const RETENTION_DAYS = 30;
export const HALF_LIFE_DAYS = 7;
export const MAX_TRACKED_TOOLS = 50;
export const MAX_PINNED = 8;

export const emptyUsage = (): UsageState => ({ version: 1, tools: {}, pinned: [] });

export const dayIndex = (time: number): number => Math.floor(time / DAY_MS);

/** Exponentially decayed sum of opens over the retention window. */
export function frecency(usage: ToolUsage, now: number): number {
  const today = dayIndex(now);

  return Object.entries(usage.days).reduce((sum, [day, opens]) => {
    const age = today - Number(day);

    return age < 0 || age > RETENTION_DAYS ? sum : sum + opens * 0.5 ** (age / HALF_LIFE_DAYS);
  }, 0);
}

export function recordOpen(state: UsageState, toolId: string, now: number): UsageState {
  const current = state.tools[toolId] ?? { count: 0, lastUsedAt: 0, days: {} };
  const day = String(dayIndex(now));

  return prune(
    {
      ...state,
      tools: {
        ...state.tools,
        [toolId]: {
          count: current.count + 1,
          lastUsedAt: now,
          days: { ...current.days, [day]: (current.days[day] ?? 0) + 1 },
        },
      },
    },
    now,
    undefined,
  );
}

/**
 * Drops expired day buckets, unknown tools (removed from the registry) and
 * the least recently used entries beyond the cap. `knownIds` undefined keeps every id.
 */
export function prune(state: UsageState, now: number, knownIds: ReadonlySet<string> | undefined): UsageState {
  const oldest = dayIndex(now) - RETENTION_DAYS;
  const kept = Object.entries(state.tools)
    .filter(([id]) => !knownIds || knownIds.has(id))
    .map(([id, usage]) => {
      const days = Object.fromEntries(Object.entries(usage.days).filter(([day]) => Number(day) >= oldest));

      return [id, { ...usage, days }] as const;
    })
    .filter(([, usage]) => Object.keys(usage.days).length > 0)
    .sort(([, a], [, b]) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, MAX_TRACKED_TOOLS);

  return {
    ...state,
    tools: Object.fromEntries(kept),
    pinned: knownIds ? state.pinned.filter((id) => knownIds.has(id)) : state.pinned,
  };
}

export const rankRecent = (state: UsageState, limit: number): string[] =>
  Object.entries(state.tools)
    .sort(([, a], [, b]) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, limit)
    .map(([id]) => id);

export const rankFrequent = (state: UsageState, now: number, limit: number): string[] =>
  Object.entries(state.tools)
    .map(([id, usage]) => ({ id, score: frecency(usage, now), lastUsedAt: usage.lastUsedAt }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.lastUsedAt - a.lastUsedAt)
    .slice(0, limit)
    .map((entry) => entry.id);

export function togglePin(state: UsageState, toolId: string): UsageState {
  if (state.pinned.includes(toolId)) {
    return { ...state, pinned: state.pinned.filter((id) => id !== toolId) };
  }

  return state.pinned.length >= MAX_PINNED ? state : { ...state, pinned: [...state.pinned, toolId] };
}

/** Validates untrusted stored JSON; anything malformed becomes an empty state. */
export function parseUsage(raw: string | null): UsageState {
  if (!raw) {
    return emptyUsage();
  }

  try {
    const data: unknown = JSON.parse(raw);

    if (typeof data !== 'object' || data === null || (data as { version?: unknown }).version !== 1) {
      return emptyUsage();
    }

    const { tools, pinned } = data as { tools?: unknown; pinned?: unknown };
    const safeTools: Record<string, ToolUsage> = {};

    if (typeof tools === 'object' && tools !== null) {
      for (const [id, value] of Object.entries(tools as Record<string, unknown>)) {
        const usage = value as { count?: unknown; lastUsedAt?: unknown; days?: unknown } | null;

        if (
          usage &&
          typeof usage.count === 'number' &&
          typeof usage.lastUsedAt === 'number' &&
          typeof usage.days === 'object' &&
          usage.days !== null
        ) {
          const days: Record<string, number> = {};

          for (const [day, opens] of Object.entries(usage.days as Record<string, unknown>)) {
            if (/^\d+$/.test(day) && typeof opens === 'number') {
              days[day] = opens;
            }
          }

          safeTools[id] = { count: usage.count, lastUsedAt: usage.lastUsedAt, days };
        }
      }
    }

    const safePinned = Array.isArray(pinned)
      ? [...new Set(pinned.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_PINNED)
      : [];

    return { version: 1, tools: safeTools, pinned: safePinned };
  } catch {
    return emptyUsage();
  }
}
