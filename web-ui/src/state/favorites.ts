export const favoritesStorageKey = 'helpmedev.favorites.v1';
export const MAX_FAVORITES = 100;

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

/** Stored data is untrusted: anything malformed becomes an empty list. */
export function parseFavorites(raw: string | null): string[] {
  if (!raw) {
    return [];
  }

  try {
    const value: unknown = JSON.parse(raw);

    return Array.isArray(value)
      ? [...new Set(value.filter((item): item is string => typeof item === 'string' && SLUG.test(item)))].slice(
          0,
          MAX_FAVORITES,
        )
      : [];
  } catch {
    return [];
  }
}

export function toggleFavorite(favorites: readonly string[], slug: string): string[] {
  if (favorites.includes(slug)) {
    return favorites.filter((item) => item !== slug);
  }

  return SLUG.test(slug) ? [slug, ...favorites].slice(0, MAX_FAVORITES) : [...favorites];
}
