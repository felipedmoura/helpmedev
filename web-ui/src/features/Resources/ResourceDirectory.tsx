import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { useResourceFacets, useResourceSearch } from '_api/hooks/resources';
import { parseResourceKind, type ResourceKind } from '_enums/ExternalResource/ResourceKind';
import { ResourceSectionInfo, type ResourceSection } from '_enums/ExternalResource/ResourceSection';
import { ResourceCard } from '_features/Resources/ResourceCard';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { useDebouncedValue } from '_hooks/ui/useDebouncedValue';
import { LoadingState, MessageState } from '_layout/states';
import { useFavorites } from '_state/useFavorites';
import { Button, Checkbox, Chip, Eyebrow, Heading, Input, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

/**
 * Browsable directory for one catalog section. Filters live in the URL
 * (?kind=&tag=&q=) so views can be shared and survive reloads.
 */
export function ResourceDirectory({
  section,
  embedded = false,
  keep = {},
}: {
  section: ResourceSection;
  /** Inside another page that already shows the section's header and spacing (Discover). */
  embedded?: boolean;
  /** Parameters that stay when the filters are cleared (the page's own, such as the selected view). */
  keep?: Record<string, string>;
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const kind = parseResourceKind(params.get('kind'));
  const tag = params.get('tag') ?? undefined;
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const { favorites } = useFavorites();
  const debouncedQuery = useDebouncedValue(query.trim());
  const Icon = ResourceSectionInfo[section].icon;

  useDocumentTitle(t(`resources.sections.${section}.name`));

  const update = useCallback(
    (changes: Record<string, string | undefined>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);

          for (const [key, value] of Object.entries(changes)) {
            if (value) {
              next.set(key, value);
            } else {
              next.delete(key);
            }
          }

          return next.toString() === current.toString() ? current : next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Keep the URL in sync with the (debounced) search box.
  useEffect(() => {
    update({ q: debouncedQuery });
  }, [debouncedQuery, update]);

  const facets = useResourceFacets(section);
  const search = useResourceSearch({ section, kind, tag, q: debouncedQuery || undefined });
  const loaded = search.data?.pages.flatMap((page) => page.data) ?? [];
  const resources = favoritesOnly ? loaded.filter((resource) => favorites.includes(resource.slug)) : loaded;
  const total = search.data?.pages[0]?.meta.total;
  const filtered = Boolean(kind ?? tag ?? debouncedQuery);

  const selectKind = (value: ResourceKind | undefined) => {
    update({ kind: value });
  };

  return (
    <div className={embedded ? 'flex flex-col gap-6' : 'flex flex-col gap-6 py-8 sm:py-12'}>
      {!embedded && (
        <header className="flex flex-col gap-3">
          <Eyebrow className="flex items-center gap-1.5">
            <Icon aria-hidden className="text-accent-ink size-3.5" />
            {t(`resources.sections.${section}.eyebrow`)}
          </Eyebrow>
          <Heading level={1}>{t(`resources.sections.${section}.name`)}</Heading>
          <Text muted className="max-w-2xl">
            {t(`resources.sections.${section}.description`)}
          </Text>
        </header>
      )}

      <section aria-label={t('resources.filters')} className="flex flex-col gap-4">
        <div className="relative max-w-md">
          <label htmlFor="resource-search" className="sr-only">
            {t('resources.searchLabel')}
          </label>
          <Search
            aria-hidden
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            id="resource-search"
            type="search"
            value={query}
            placeholder={t('resources.searchPlaceholder')}
            autoComplete="off"
            className="pl-9"
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
        </div>

        <Checkbox
          label={t('resources.favoritesOnly')}
          checked={favoritesOnly}
          onChange={(event) => {
            setFavoritesOnly(event.target.checked);
          }}
        />

        {facets.data && (
          <>
            <div role="group" aria-label={t('resources.kind')} className="flex flex-wrap gap-2">
              <Chip
                pressed={!kind}
                onClick={() => {
                  selectKind(undefined);
                }}
              >
                {t('resources.allKinds')}
              </Chip>
              {facets.data.kinds.map((facet) => (
                <Chip
                  key={facet.kind}
                  pressed={kind === facet.kind}
                  onClick={() => {
                    selectKind(kind === facet.kind ? undefined : facet.kind);
                  }}
                >
                  {t(`resources.kinds.${facet.kind}`)} <span className="opacity-70">{facet.count}</span>
                </Chip>
              ))}
            </div>
            {facets.data.tags.length > 0 && (
              <div role="group" aria-label={t('resources.tags')} className="flex flex-wrap gap-1.5">
                {facets.data.tags.map((facet) => (
                  <Chip
                    key={facet.tag}
                    pressed={tag === facet.tag}
                    className="h-7 px-2.5"
                    onClick={() => {
                      update({ tag: tag === facet.tag ? undefined : facet.tag });
                    }}
                  >
                    #{facet.tag}
                  </Chip>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="resource-results" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="resource-results" className="text-ink-muted font-mono text-sm" aria-live="polite">
            {total !== undefined ? t('resources.results', { count: total }) : t('resources.loading')}
          </h2>
          {filtered && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQuery('');
                setParams(new URLSearchParams(keep), { replace: true });
              }}
            >
              {t('resources.clearFilters')}
            </Button>
          )}
        </div>

        {search.isPending ? (
          <LoadingState label={t('resources.loading')} />
        ) : search.isError ? (
          <MessageState
            title={t('errors.title')}
            body={describeApiError(search.error, t)}
            action={<Button onClick={() => void search.refetch()}>{t('actions.retry')}</Button>}
          />
        ) : resources.length === 0 ? (
          <MessageState title={t('resources.emptyTitle')} body={t('resources.emptyBody')} />
        ) : (
          <>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {resources.map((resource) => (
                <ResourceCard
                  key={resource.slug}
                  resource={resource}
                  onTag={(value) => {
                    update({ tag: value });
                  }}
                />
              ))}
            </ul>
            {search.hasNextPage && (
              <Button
                className="self-center"
                disabled={search.isFetchingNextPage}
                onClick={() => void search.fetchNextPage()}
              >
                {search.isFetchingNextPage ? t('resources.loading') : t('resources.loadMore')}
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
