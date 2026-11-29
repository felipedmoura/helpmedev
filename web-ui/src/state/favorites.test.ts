import { MAX_FAVORITES, parseFavorites, toggleFavorite } from './favorites';

describe('favorites', () => {
  it('treats malformed storage as empty and drops invalid entries', () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites('{oops')).toEqual([]);
    expect(parseFavorites('{"a":1}')).toEqual([]);
    expect(parseFavorites('["mdn", 3, "<script>", "mdn", "php-manual"]')).toEqual(['mdn', 'php-manual']);
  });

  it('toggles, puts new favorites first and caps the list', () => {
    expect(toggleFavorite(['a'], 'b')).toEqual(['b', 'a']);
    expect(toggleFavorite(['b', 'a'], 'b')).toEqual(['a']);
    expect(toggleFavorite(['a'], 'Not A Slug!')).toEqual(['a']);

    const full = Array.from({ length: MAX_FAVORITES }, (_v, index) => `r${String(index)}`);

    expect(toggleFavorite(full, 'new')).toHaveLength(MAX_FAVORITES);
    expect(toggleFavorite(full, 'new')[0]).toBe('new');
  });
});
