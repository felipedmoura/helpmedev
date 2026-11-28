import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';

import { searchPath } from '_hooks/app/links';
import { Input } from '_ui';

/** Catalog filter bound to `/?q=` so a search can be shared as a link. */
export function SearchField() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';

  const update = (value: string) => void navigate(searchPath(value), { replace: true });

  return (
    <div role="search" className="relative w-full max-w-xl">
      <label htmlFor="tool-search" className="sr-only">
        {t('search.label')}
      </label>
      <Search
        aria-hidden
        className="text-ink-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <Input
        id="tool-search"
        type="search"
        value={query}
        placeholder={t('search.placeholder')}
        autoComplete="off"
        onChange={(e) => {
          update(e.target.value);
        }}
        className="h-11 pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            update('');
          }}
          aria-label={t('search.clear')}
          className="text-ink-muted hover:text-ink absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer p-1"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
