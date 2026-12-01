import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { useContentSearch } from '_api/hooks/content';
import { contentKinds, parseContentKind, type ContentKind } from '_enums/Content/ContentKind';
import { ContentSort, parseContentSort } from '_enums/Content/ContentSort';
import { parseContentTopic, type ContentTopic } from '_enums/Content/ContentTopic';
import { recordActivity } from '_state/personalization';
import { useDebouncedValue } from '_hooks/ui/useDebouncedValue';
import { LoadingState, MessageState } from '_layout/states';
import { Button, Chip, Input, SegmentedControl, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { FeedItem } from './FeedItem';
import { SourcesNote } from './SourcesNote';
import { TechnologyCard } from './TechnologyCard';
import { TopicFilter } from './TopicFilter';

/**
 * What the platform discovers, newest or best first. Filters live in the URL (?topic=&kind=&sort=&q=) so a view can
 * be shared and survives a reload.
 */
export function FeedView() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const topics = params.getAll('topic').flatMap((value) => parseContentTopic(value) ?? []);
  const kind = parseContentKind(params.get('kind'));
  const rawTechnology = params.get('technology');
  const technology = rawTechnology && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(rawTechnology) ? rawTechnology : undefined;
  const sort = parseContentSort(params.get('sort')) === ContentSort.Top ? ContentSort.Top : ContentSort.Recent;
  const [query, setQuery] = useState(params.get('q') ?? '');
  const debouncedQuery = useDebouncedValue(query.trim());
  const [now] = useState(() => new Date());

  const update = useCallback(
    (change: (next: URLSearchParams) => void) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);

          change(next);

          return next.toString() === current.toString() ? current : next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Keep the URL in sync with the (debounced) search box.
  useEffect(() => {
    update((next) => {
      if (debouncedQuery) {
        next.set('q', debouncedQuery);
      } else {
        next.delete('q');
      }
    });
  }, [debouncedQuery, update]);

  const feed = useContentSearch({
    topic: topics.length > 0 ? topics : undefined,
    technology,
    kind,
    q: debouncedQuery || undefined,
    sort,
  });
  const items = feed.data?.pages.flatMap((page) => page.data) ?? [];
  const total = feed.data?.pages[0]?.meta.total;
  const filtered = topics.length > 0 || Boolean(kind) || Boolean(technology) || Boolean(debouncedQuery);

  const toggleTopic = (topic: ContentTopic) => {
    if (!topics.includes(topic)) {
      recordActivity('topic_explored', [topic]);
    }

    update((next) => {
      const id: string = topic;
      const current = next.getAll('topic');

      next.delete('topic');
      (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]).forEach((value) => {
        next.append('topic', value);
      });
    });
  };

  const selectTechnology = (id: string | undefined) => {
    update((next) => {
      if (id) {
        next.set('technology', id);
      } else {
        next.delete('technology');
      }
    });
  };

  const selectKind = (value: ContentKind | undefined) => {
    update((next) => {
      if (value) {
        next.set('kind', value);
      } else {
        next.delete('kind');
      }
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <section aria-label={t('resources.filters')} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-md">
            <label htmlFor="discover-search" className="sr-only">
              {t('discover.search.label')}
            </label>
            <Search
              aria-hidden
              className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              id="discover-search"
              type="search"
              value={query}
              placeholder={t('discover.search.placeholder')}
              autoComplete="off"
              className="pl-9"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          <SegmentedControl
            label={t('discover.sort.label')}
            value={sort}
            options={[
              { value: ContentSort.Recent, label: t('discover.sort.recent') },
              { value: ContentSort.Top, label: t('discover.sort.top') },
            ]}
            onChange={(value) => {
              update((next) => {
                if (value === ContentSort.Top) {
                  next.set('sort', value);
                } else {
                  next.delete('sort');
                }
              });
            }}
          />
        </div>

        {technology && (
          <TechnologyCard
            id={technology}
            onSelect={selectTechnology}
            onTopic={toggleTopic}
            onClear={() => {
              selectTechnology(undefined);
            }}
          />
        )}

        <TopicFilter
          active={topics}
          onToggle={toggleTopic}
          onClear={() => {
            update((next) => {
              next.delete('topic');
            });
          }}
        />

        <div role="group" aria-label={t('discover.kinds.label')} className="flex flex-wrap gap-1.5">
          <Chip
            className="h-7 px-2.5"
            pressed={!kind}
            onClick={() => {
              selectKind(undefined);
            }}
          >
            {t('discover.kinds.all')}
          </Chip>
          {contentKinds.map((value) => (
            <Chip
              key={value}
              className="h-7 px-2.5"
              pressed={kind === value}
              onClick={() => {
                selectKind(kind === value ? undefined : value);
              }}
            >
              {t(`content.kinds.${value}`)}
            </Chip>
          ))}
        </div>
      </section>

      <section aria-labelledby="discover-results" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="discover-results" className="text-ink-muted font-mono text-sm" aria-live="polite">
            {total !== undefined ? t('discover.results', { count: total }) : t('discover.loading')}
          </h2>
          {filtered && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQuery('');
                update((next) => {
                  ['topic', 'kind', 'technology', 'q', 'sort'].forEach((key) => {
                    next.delete(key);
                  });
                });
              }}
            >
              {t('resources.clearFilters')}
            </Button>
          )}
        </div>

        {feed.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : feed.isError ? (
          <MessageState
            title={t('errors.title')}
            body={describeApiError(feed.error, t)}
            action={<Button onClick={() => void feed.refetch()}>{t('actions.retry')}</Button>}
          />
        ) : items.length === 0 ? (
          filtered ? (
            <MessageState title={t('discover.emptyTitle')} body={t('discover.emptyBody')} />
          ) : (
            <MessageState title={t('discover.collectingTitle')} body={t('discover.collectingBody')} />
          )
        ) : (
          <>
            <ul>
              {items.map((item) => (
                <FeedItem
                  key={item.id}
                  item={item}
                  now={now}
                  activeTopics={topics}
                  onTopic={toggleTopic}
                  onTechnology={selectTechnology}
                />
              ))}
            </ul>
            {feed.hasNextPage && (
              <Button
                className="self-center"
                disabled={feed.isFetchingNextPage}
                onClick={() => void feed.fetchNextPage()}
              >
                {feed.isFetchingNextPage ? t('discover.loading') : t('discover.loadMore')}
              </Button>
            )}
          </>
        )}
      </section>

      <footer className="flex flex-col gap-3">
        <Text muted className="text-sm">
          {t('discover.fromSource')}
        </Text>
        <SourcesNote />
      </footer>
    </div>
  );
}
