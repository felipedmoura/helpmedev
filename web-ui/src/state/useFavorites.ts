import { useCallback, useSyncExternalStore } from 'react';

import { favoritesStorageKey, parseFavorites, toggleFavorite } from '_state/favorites';

const CHANGE_EVENT = 'helpmedev:favorites';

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
    return localStorage.getItem(favoritesStorageKey) ?? '';
  } catch {
    return '';
  }
};

/** Favorite catalog resources, kept in this browser only (ADR 0010). */
export function useFavorites() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  const favorites = parseFavorites(raw || null);

  const toggle = useCallback((slug: string) => {
    try {
      localStorage.setItem(favoritesStorageKey, JSON.stringify(toggleFavorite(parseFavorites(read() || null), slug)));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Blocked or full storage: favorites are a convenience and must never break the page.
    }
  }, []);

  return { favorites, toggle };
}
