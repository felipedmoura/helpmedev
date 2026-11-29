import { useSyncExternalStore } from 'react';

import type { AgentActivity } from './register';

/** In-memory log of agent calls in this tab, newest first. Never persisted, never sent anywhere. */
const MAX_ENTRIES = 50;

let entries: readonly AgentActivity[] = [];
const listeners = new Set<() => void>();

export function recordAgentActivity(activity: AgentActivity): void {
  entries = [activity, ...entries].slice(0, MAX_ENTRIES);
  listeners.forEach((listener) => {
    listener();
  });
}

export function clearAgentActivity(): void {
  entries = [];
  listeners.forEach((listener) => {
    listener();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useAgentActivity(): readonly AgentActivity[] {
  return useSyncExternalStore(
    subscribe,
    () => entries,
    () => entries,
  );
}
