import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { ContentTopic } from '_enums/Content/ContentTopic';
import type { ContentItem } from '_models/Content';
import { recordActivity } from '_state/personalization';
import { Badge } from '_ui';

import { compactNumber, relativeTime } from './relative-time';

/** Counters a source may report that we know how to name; anything else is not shown. */
const metricKeys = ['points', 'comments', 'reactions', 'stars', 'likes', 'upvotes', 'score'] as const;

/**
 * One discovered item as a dense row: where it is from and when, the title linking to the original, the source's own
 * summary, topics, and the other places it appeared. The text is the source's; it is rendered as text only.
 */
export function FeedItem({
  item,
  now,
  activeTopics,
  onTopic,
  onTechnology,
  reasons = [],
}: {
  item: ContentItem;
  now: Date;
  activeTopics: readonly ContentTopic[];
  onTopic: (topic: ContentTopic) => void;
  /** Moves to a technology and its neighborhood. Without it the names are plain text. */
  onTechnology?: (id: string) => void;
  /** Interests that put this item here, for "because...". */
  reasons?: readonly ContentTopic[];
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en';
  const others = item.sources.filter((entry) => entry.source && entry.source.slug !== item.source?.slug);
  const own = item.sources.find((entry) => entry.source?.slug === item.source?.slug);

  // Opening an item teaches the profile its topics (and only its topics). Following a recommendation counts a bit more.
  const opened = () => {
    recordActivity(
      reasons.length > 0 ? 'recommendation_clicked' : 'item_opened',
      item.topics.map((topic) => topic.id),
    );
  };

  const figures = (metrics: Record<string, number> | undefined) =>
    metricKeys
      .filter((key) => typeof metrics?.[key] === 'number' && metrics[key] > 0)
      .map((key) => `${compactNumber(metrics?.[key] ?? 0, locale)} ${t(`discover.metrics.${key}`)}`);

  return (
    <li className="border-line flex flex-col gap-1.5 border-b py-4 last:border-b-0">
      <div className="text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
        <Badge tone="muted">{t(`content.kinds.${item.kind}`)}</Badge>
        {item.source && <span>{item.source.name}</span>}
        {item.published_at && <time dateTime={item.published_at}>{relativeTime(item.published_at, now, locale)}</time>}
        {figures(own?.metrics).map((figure) => (
          <span key={figure}>{figure}</span>
        ))}
      </div>

      <h3 className="leading-snug font-semibold tracking-tight">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          onClick={opened}
          onAuxClick={opened}
          className="hover:text-accent-ink inline-flex items-baseline gap-1.5 underline-offset-4 hover:underline"
        >
          {item.title}
          <ExternalLink aria-hidden className="size-3.5 shrink-0 self-center" />
          <span className="sr-only">({t('resources.opensInNewTab')})</span>
        </a>
      </h3>

      {item.summary && <p className="text-ink-muted line-clamp-2 text-sm leading-snug">{item.summary}</p>}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {item.topics.length > 0 && (
          <ul aria-label={t('discover.topics.label')} className="flex flex-wrap gap-1.5">
            {item.topics.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  aria-pressed={activeTopics.includes(topic.id)}
                  onClick={() => {
                    onTopic(topic.id);
                  }}
                  className="bg-paper-sunken hover:text-accent-ink aria-pressed:text-accent-ink cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-xs"
                >
                  {t(`content.topics.${topic.id}`)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {item.technologies.length > 0 && (
          <ul
            aria-label={t('discover.technology.label')}
            className="text-ink-subtle flex flex-wrap gap-x-2 font-mono text-xs"
          >
            {item.technologies.map((tech) => (
              <li key={tech.id}>
                {onTechnology ? (
                  <button
                    type="button"
                    onClick={() => {
                      onTechnology(tech.id);
                    }}
                    className="hover:text-accent-ink cursor-pointer underline-offset-4 hover:underline"
                  >
                    {tech.name}
                  </button>
                ) : (
                  tech.name
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {reasons.length > 0 && (
        <p className="text-accent-ink text-xs">
          {t('personalization.because', { topics: reasons.map((topic) => t(`content.topics.${topic}`)).join(', ') })}
        </p>
      )}

      {others.length > 0 && (
        <p className="text-ink-muted text-xs">
          {t('discover.alsoOn')}{' '}
          {others.map((entry, index) => (
            <span key={`${entry.source?.slug ?? ''}-${entry.url}`}>
              {index > 0 && ' · '}
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                className="hover:text-ink underline underline-offset-4"
              >
                {entry.source?.name}
              </a>
              {figures(entry.metrics).length > 0 && ` (${figures(entry.metrics).join(', ')})`}
            </span>
          ))}
        </p>
      )}
    </li>
  );
}
