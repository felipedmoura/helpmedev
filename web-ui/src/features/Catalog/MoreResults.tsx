import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { useContentSearch } from '_api/hooks/content';
import { useResourceSearch } from '_api/hooks/resources';
import { FeedItem } from '_features/Discover/FeedItem';
import { LoadingState } from '_layout/states';
import { Badge, Button, Heading, Text } from '_ui';

const SHOWN = 5;

/**
 * Searching tools happens in the browser and sends nothing. This goes further, to discovered content and the curated
 * directory, and that needs the server, so it only happens when the person presses the button that says so.
 */
export function MoreResults({ query }: { query: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [asked, setAsked] = useState<string | null>(null);
  const active = asked === query && query.length >= 2;
  const [now] = useState(() => new Date());
  const content = useContentSearch({ q: query, per_page: SHOWN }, active);
  const resources = useResourceSearch({ q: query }, active);

  if (query.length < 2) {
    return null;
  }

  if (!active) {
    return (
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            setAsked(query);
          }}
        >
          {t('search.more.button', { query })}
        </Button>
        <Text muted className="max-w-2xl text-sm">
          {t('search.more.note')}
        </Text>
      </div>
    );
  }

  const items = content.data?.pages[0]?.data.slice(0, SHOWN) ?? [];
  const found = resources.data?.pages[0]?.data.slice(0, SHOWN) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="more-discoveries" className="flex flex-col gap-2">
        <Heading level={2} id="more-discoveries">
          {t('search.more.discoveries')}
        </Heading>
        {content.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : content.isError ? (
          <Text muted>{t('search.more.error')}</Text>
        ) : items.length === 0 ? (
          <Text muted>{t('search.more.none')}</Text>
        ) : (
          <>
            <ul>
              {items.map((item) => (
                <FeedItem
                  key={item.id}
                  item={item}
                  now={now}
                  activeTopics={[]}
                  onTopic={(topic) => {
                    void navigate(`/discover?topic=${topic}`);
                  }}
                />
              ))}
            </ul>
            <Link
              to={`/discover?q=${encodeURIComponent(query)}`}
              className="text-ink-muted hover:text-ink text-sm underline underline-offset-4"
            >
              {t('search.more.seeAll')}
            </Link>
          </>
        )}
      </section>

      <section aria-labelledby="more-resources" className="flex flex-col gap-2">
        <Heading level={2} id="more-resources">
          {t('search.more.resources')}
        </Heading>
        {resources.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : resources.isError ? (
          <Text muted>{t('search.more.error')}</Text>
        ) : found.length === 0 ? (
          <Text muted>{t('search.more.none')}</Text>
        ) : (
          <>
            <ul className="divide-line divide-y">
              {found.map((resource) => (
                <li key={resource.slug} className="flex flex-col gap-1 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="muted">{t(`resources.kinds.${resource.kind}`)}</Badge>
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-accent-ink inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
                    >
                      {resource.name}
                      <ExternalLink aria-hidden className="size-3.5" />
                      <span className="sr-only">({t('resources.opensInNewTab')})</span>
                    </a>
                  </div>
                  <p className="text-ink-muted text-sm">{resource.description}</p>
                </li>
              ))}
            </ul>
            <Link
              to={`/resources?q=${encodeURIComponent(query)}`}
              className="text-ink-muted hover:text-ink text-sm underline underline-offset-4"
            >
              {t('search.more.seeResources')}
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
