/** Everything the app keeps in this browser, so people can see and remove it. */
export const localStorageKeys = [
  { key: 'helpmedev.usage.v1', purpose: 'usage' },
  { key: 'helpmedev.favorites.v1', purpose: 'favorites' },
  { key: 'helpmedev.history.v1', purpose: 'history' },
  { key: 'helpmedev.voter.v1', purpose: 'voter' },
  { key: 'helpmedev.agents.v1', purpose: 'agents' },
  { key: 'helpmedev.theme', purpose: 'theme' },
  { key: 'helpmedev.sidebar', purpose: 'sidebar' },
  { key: 'i18nextLng', purpose: 'language' },
] as const;

export function clearLocalData(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  for (const { key } of localStorageKeys) {
    storage.removeItem(key);
  }
}
