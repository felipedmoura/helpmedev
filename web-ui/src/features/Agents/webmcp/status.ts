import { useSyncExternalStore } from 'react';

export interface WebMcpStatus {
  /** The browser exposes `document.modelContext`. */
  supported: boolean;
  /** Names currently registered by this page. */
  registered: readonly string[];
  /** Tools the browser refused to register. */
  failed: readonly string[];
}

let status: WebMcpStatus = { supported: false, registered: [], failed: [] };
const listeners = new Set<() => void>();

export function setWebMcpStatus(next: Partial<WebMcpStatus>): void {
  status = { ...status, ...next };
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

export function useWebMcpStatus(): WebMcpStatus {
  return useSyncExternalStore(
    subscribe,
    () => status,
    () => status,
  );
}
