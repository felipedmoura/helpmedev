import type { ContentTopic } from '_enums/Content/ContentTopic';

import {
  activityStorageKey,
  appendEvent,
  computeInterests,
  parseActivity,
  parsePreferences,
  preferencesStorageKey,
  type ActivityEvent,
  type ActivityType,
  type Interest,
  type Preferences,
} from './interest-model';

export const PERSONALIZATION_EVENT = 'helpmedev:personalization';
/** The same action twice within this window (a double click) counts once. */
const DEDUPE_MS = 3000;

/** One string that changes whenever either stored value does: the snapshot `useSyncExternalStore` compares. */
export function readSnapshot(): string {
  try {
    return `${localStorage.getItem(activityStorageKey) ?? ''}\u0000${localStorage.getItem(preferencesStorageKey) ?? ''}`;
  } catch {
    return '\u0000';
  }
}

export interface PersonalizationState {
  events: ActivityEvent[];
  preferences: Preferences;
  interests: Interest[];
}

export function stateFrom(snapshot: string, now: number): PersonalizationState {
  const [activity = '', preferences = ''] = snapshot.split('\u0000');
  const parsed = parsePreferences(preferences || null);
  const events = parseActivity(activity || null, now);

  return { events, preferences: parsed, interests: computeInterests(events, parsed, now) };
}

/**
 * The profile as of now. The result depends on the clock (interest fades), but it is only recomputed when the stored
 * data changes, which is what callers memoize on.
 */
export function stateNow(snapshot: string): PersonalizationState {
  return stateFrom(snapshot, Date.now());
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(PERSONALIZATION_EVENT));
  } catch {
    // Blocked or full storage: personalization is a convenience and must never break the page.
  }
}

let last = { key: '', at: 0 };

/**
 * Remembers that something happened, with the topics involved and nothing else: never a query, a URL or tool input.
 * Does nothing while personalization is off.
 */
export function recordActivity(type: ActivityType, topics: readonly ContentTopic[], now = Date.now()): void {
  const snapshot = readSnapshot();
  const { events, preferences } = stateFrom(snapshot, now);
  const key = `${type}:${topics.join(',')}`;

  if (!preferences.enabled || topics.length === 0 || (last.key === key && now - last.at < DEDUPE_MS)) {
    return;
  }

  last = { key, at: now };
  write(activityStorageKey, appendEvent(events, { type, at: now, topics: [...topics] }, now));
}

export function savePreferences(change: (current: Preferences) => Preferences): void {
  write(preferencesStorageKey, change(stateFrom(readSnapshot(), Date.now()).preferences));
}

/** Forgets what was learned and what was chosen. Whether personalization is on is a setting, so it stays. */
export function resetProfile(): void {
  const { preferences } = stateFrom(readSnapshot(), Date.now());

  try {
    localStorage.removeItem(activityStorageKey);
  } catch {
    // Nothing to remove.
  }

  write(preferencesStorageKey, { ...preferences, explicit: {} });
}
