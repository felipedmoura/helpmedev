import type { CSSProperties } from 'react';
import { CheckCircle2, ChevronUp, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { RoadmapItem } from '_models/Roadmap';
import { cx } from '_utils/cx';

import { formatShipped } from './board';

interface RoadmapCardProps {
  item: RoadmapItem;
  index: number;
  voted: boolean;
  busy: boolean;
  onVote: (item: RoadmapItem, vote: boolean) => void;
  onTag: (tag: string) => void;
}

export function RoadmapCard({ item, index, voted, busy, onVote, onTag }: RoadmapCardProps) {
  const { t, i18n } = useTranslation();

  return (
    <article
      style={{ '--i': index } as CSSProperties}
      className="reveal bg-paper-raised flex flex-col gap-3 rounded-md p-4 transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="flex flex-col gap-1.5">
        <h3 className="leading-snug font-semibold tracking-tight text-balance">{item.title}</h3>
        <p className="text-ink-muted text-sm leading-snug">{item.summary}</p>
      </div>

      {item.tags.length > 0 && (
        <ul aria-label={t('roadmap.tags')} className="flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={() => {
                  onTag(tag);
                }}
                className="bg-paper-sunken text-ink-muted hover:text-accent-ink cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-xs"
              >
                #{tag}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
        {item.votable ? (
          <button
            type="button"
            aria-pressed={voted}
            disabled={busy}
            onClick={() => {
              onVote(item, !voted);
            }}
            className={cx(
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 font-mono text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-95 disabled:cursor-wait disabled:opacity-60',
              voted ? 'bg-accent-soft text-accent-ink' : 'bg-paper-sunken text-ink-muted hover:text-ink',
            )}
          >
            <ChevronUp
              aria-hidden
              className={cx('size-3.5 transition-transform duration-200', voted && '-translate-y-px')}
            />
            {/* The accessible name is built from the visible text ("Vote 2") plus context, so it always contains the label. */}
            <span>{voted ? t('roadmap.voted') : t('roadmap.voteShort')}</span>{' '}
            <span aria-hidden className="text-ink-subtle">
              ·
            </span>{' '}
            <span>{item.votes}</span>{' '}
            <span className="sr-only">{t(voted ? 'roadmap.srUnvote' : 'roadmap.srVote', { title: item.title })}</span>
          </button>
        ) : (
          <span className="text-ok inline-flex items-center gap-1.5 font-mono text-xs font-medium">
            <CheckCircle2 aria-hidden className="size-3.5" />
            {item.shipped_on
              ? t('roadmap.shippedOn', { date: formatShipped(item.shipped_on, i18n.language) })
              : t('roadmap.shipped')}
          </span>
        )}

        {item.issue_url && (
          <a
            href={item.issue_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink-muted hover:text-ink inline-flex items-center gap-1 font-mono text-xs underline underline-offset-4"
          >
            {t('roadmap.discuss')}
            <ExternalLink aria-hidden className="size-3" />
            <span className="sr-only">({t('resources.opensInNewTab')})</span>
          </a>
        )}
      </div>
    </article>
  );
}
