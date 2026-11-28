import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { homePath, searchPath } from '_hooks/app/links';

/** Global search bound to `/?q=`. Press "/" anywhere to focus it. */
export function SearchField() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const input = useRef<HTMLInputElement>(null);

  const onHome = location.pathname === homePath;
  const query = onHome ? (params.get('q') ?? '') : '';

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]');

      if (event.key === '/' && !typing) {
        event.preventDefault();
        input.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const update = (value: string) => void navigate(searchPath(value), { replace: onHome });

  return (
    <div role="search" className="relative w-full">
      <label htmlFor="tool-search" className="sr-only">
        {t('search.label')}
      </label>
      <Search
        aria-hidden
        className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <input
        ref={input}
        id="tool-search"
        type="search"
        value={query}
        placeholder={t('search.placeholder')}
        autoComplete="off"
        onChange={(e) => {
          update(e.target.value);
        }}
        className="bg-paper-raised border-line-strong placeholder:text-ink-muted/70 focus-visible:border-accent h-10 w-full rounded-sm border-[1.5px] pr-16 pl-9 font-mono text-sm focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {query ? (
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
      ) : (
        <kbd className="border-line text-ink-muted absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm border px-1.5 font-mono text-[11px]">
          /
        </kbd>
      )}
    </div>
  );
}
