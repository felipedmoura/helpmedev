/**
 * Opt-in input history (ADR 0019). Pure functions: storage and React wiring live in `useHistory.ts`.
 * Stored data is untrusted on read, and every limit is enforced on write.
 */
export const historyStorageKey = 'helpmedev.history.v1';
export const MAX_ENTRIES_PER_TOOL = 10;
export const MAX_TOOLS = 30;
export const MAX_ENTRY_LENGTH = 2000;

/** Inputs of these tools are credentials by nature, so they are never recorded (even with history on). */
export const historyExcludedTools: ReadonlySet<string> = new Set([
  'jwt-decoder',
  'totp-generator',
  'bcrypt-hash',
  'hash-generator',
  // Pasted material may include private keys.
  'certificate-key-matcher',
  'asn1-inspector',
  'csr-generator',
]);

export interface HistoryEntry {
  text: string;
  /** Epoch milliseconds. */
  at: number;
}

export interface HistoryState {
  enabled: boolean;
  tools: Record<string, HistoryEntry[]>;
}

export const emptyHistory: HistoryState = { enabled: false, tools: {} };

const TOOL_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function parseHistory(raw: string | null): HistoryState {
  if (!raw) {
    return emptyHistory;
  }

  try {
    const value: unknown = JSON.parse(raw);

    if (typeof value !== 'object' || value === null || (value as { enabled?: unknown }).enabled !== true) {
      return emptyHistory;
    }

    const tools: Record<string, HistoryEntry[]> = {};
    const stored = (value as { tools?: unknown }).tools;

    if (typeof stored === 'object' && stored !== null) {
      for (const [id, entries] of Object.entries(stored).slice(0, MAX_TOOLS)) {
        if (!TOOL_ID.test(id) || historyExcludedTools.has(id) || !Array.isArray(entries)) {
          continue;
        }

        const clean = entries
          .filter(
            (entry): entry is HistoryEntry =>
              typeof entry === 'object' &&
              entry !== null &&
              typeof (entry as HistoryEntry).text === 'string' &&
              (entry as HistoryEntry).text.length > 0 &&
              (entry as HistoryEntry).text.length <= MAX_ENTRY_LENGTH &&
              Number.isFinite((entry as HistoryEntry).at),
          )
          .slice(0, MAX_ENTRIES_PER_TOOL);

        if (clean.length > 0) {
          tools[id] = clean;
        }
      }
    }

    return { enabled: true, tools };
  } catch {
    return emptyHistory;
  }
}

export function isRecordable(toolId: string, text: string): boolean {
  return (
    TOOL_ID.test(toolId) && !historyExcludedTools.has(toolId) && text.trim() !== '' && text.length <= MAX_ENTRY_LENGTH
  );
}

/** Adds `text` as the newest entry of `toolId`. Does nothing when history is off or the input is not recordable. */
export function recordEntry(state: HistoryState, toolId: string, text: string, now: number): HistoryState {
  if (!state.enabled || !isRecordable(toolId, text)) {
    return state;
  }

  const current = state.tools[toolId] ?? [];

  if (current[0]?.text === text) {
    return state;
  }

  const entries = [{ text, at: now }, ...current.filter((entry) => entry.text !== text)].slice(0, MAX_ENTRIES_PER_TOOL);
  const others = Object.entries(state.tools).filter(([id]) => id !== toolId);
  // Keep the tools used most recently when the cap is exceeded.
  const kept = others.sort(([, a], [, b]) => (b[0]?.at ?? 0) - (a[0]?.at ?? 0)).slice(0, MAX_TOOLS - 1);

  return { enabled: true, tools: { ...Object.fromEntries(kept), [toolId]: entries } };
}

export function clearTool(state: HistoryState, toolId: string): HistoryState {
  return Object.keys(state.tools).includes(toolId)
    ? { ...state, tools: Object.fromEntries(Object.entries(state.tools).filter(([id]) => id !== toolId)) }
    : state;
}

/** Turning history off deletes everything that was stored. */
export function setEnabled(state: HistoryState, enabled: boolean): HistoryState {
  return enabled ? { enabled: true, tools: state.tools } : emptyHistory;
}

export function previewOf(text: string, max = 80): string {
  const line = text.replace(/\s+/g, ' ').trim();

  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

/**
 * Tools whose input is several fields (a pattern and a text, two texts…) store them as one entry. The entry is a JSON
 * array of strings, so the storage format, limits and validation stay the same as for single-field tools.
 */
export function packFields(fields: readonly string[]): string {
  return fields.every((field) => field.trim() === '') ? '' : JSON.stringify(fields);
}

/** The fields of an entry written by `packFields`, or `null` when it is something else (or has another shape). */
export function unpackFields(entry: string, count: number): string[] | null {
  try {
    const value: unknown = JSON.parse(entry);

    return Array.isArray(value) && value.length === count && value.every((field) => typeof field === 'string')
      ? value
      : null;
  } catch {
    return null;
  }
}
