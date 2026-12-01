import { modelCacheName } from '_features/Search/semantic/model';

/** Everything the app keeps in this browser, so people can see and remove it. */
export const localStorageKeys = [
  { key: 'helpmedev.usage.v1', purpose: 'usage' },
  { key: 'helpmedev.favorites.v1', purpose: 'favorites' },
  { key: 'helpmedev.activity.v1', purpose: 'activity' },
  { key: 'helpmedev.personalization.v1', purpose: 'personalization' },
  { key: 'helpmedev.history.v1', purpose: 'history' },
  { key: 'helpmedev.voter.v1', purpose: 'voter' },
  { key: 'helpmedev.agents.v1', purpose: 'agents' },
  { key: 'helpmedev.search.v1', purpose: 'search' },
  { key: 'helpmedev.ai.v1', purpose: 'ai' },
  { key: 'helpmedev.ai.key', purpose: 'aiKey' },
  { key: 'helpmedev.theme', purpose: 'theme' },
  { key: 'helpmedev.sidebar', purpose: 'sidebar' },
  { key: 'i18nextLng', purpose: 'language' },
] as const;

export function clearLocalData(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  for (const { key } of localStorageKeys) {
    storage.removeItem(key);
  }

  // The AI key normally lives in sessionStorage (this tab only); clearing means clearing it too.
  try {
    sessionStorage.removeItem('helpmedev.ai.key');
  } catch {
    // Blocked storage: nothing to remove.
  }

  // The downloaded search model lives in Cache Storage, outside localStorage.
  if (typeof caches !== 'undefined') {
    void caches.delete(modelCacheName);
  }
}
