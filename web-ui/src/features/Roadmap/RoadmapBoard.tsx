import { useMemo, useState } from 'react';
import { Lightbulb, Route } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useRoadmap, useRoadmapVote } from '_api/hooks/roadmap';
import { repositoryUrl } from '_config';
import { fallbackLocale, LocaleInfo, locales } from '_enums/Locale';
import { RoadmapStatus, RoadmapStatusInfo, roadmapStatuses } from '_enums/RoadmapStatus';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { LoadingState, MessageState } from '_layout/states';
import type { RoadmapItem } from '_models/Roadmap';
import { useVoter } from '_state/useVoter';
import { Alert, Button, Chip, Eyebrow, Heading, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';
import { cx } from '_utils/cx';

import { filterByTag, groupByStatus, issueDraft, progressOf, suggestionUrl, tagsOf, type Progress } from './board';
import { RoadmapCard } from './RoadmapCard';

/** On a phone the columns stack: what is happening now comes first, shipped history last. Tailwind needs literal classes. */
const mobileOrder: Record<RoadmapStatus, string> = {
  [RoadmapStatus.InProgress]: 'order-1 md:order-none',
  [RoadmapStatus.Planned]: 'order-2 md:order-none',
  [RoadmapStatus.Idea]: 'order-3 md:order-none',
  [RoadmapStatus.Done]: 'order-4 md:order-none',
};

/** Shipped items are history: show the newest few and let people expand the rest. */
const DONE_PREVIEW = 5;

export function RoadmapBoard() {
  const { t, i18n } = useTranslation();
  const roadmap = useRoadmap();
  const vote = useRoadmapVote();
  const { voted, record } = useVoter();
  const [tag, setTag] = useState<string>();
  const [busy, setBusy] = useState<string>();

  useDocumentTitle(t('roadmap.name'));

  const items = useMemo(() => roadmap.data ?? [], [roadmap.data]);
  const visible = useMemo(() => filterByTag(items, tag), [items, tag]);
  const groups = useMemo(() => groupByStatus(visible), [visible]);
  const tags = useMemo(() => tagsOf(items), [items]);
  const code = locales.find((locale) => locale === i18n.resolvedLanguage) ?? fallbackLocale;
  const suggest = suggestionUrl(
    repositoryUrl,
    issueDraft(
      { code, flag: LocaleInfo[code].flag, nativeName: LocaleInfo[code].nativeName },
      { title: t('roadmap.issueTitle'), languageLabel: t('roadmap.issueLanguage'), body: t('roadmap.issueBody') },
    ),
  );

  const onVote = (item: RoadmapItem, add: boolean) => {
    setBusy(item.slug);
    vote.mutate(
      { slug: item.slug, vote: add, voter: record(item.slug, add) },
      {
        onSettled: () => {
          setBusy(undefined);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex max-w-2xl flex-col gap-3">
          <Eyebrow className="flex items-center gap-1.5">
            <Route aria-hidden className="text-accent-ink size-3.5" />
            {t('roadmap.eyebrow')}
          </Eyebrow>
          <Heading level={1}>{t('roadmap.title')}</Heading>
          <Text muted>{t('roadmap.intro')}</Text>
        </div>
        {suggest && (
          <a
            href={suggest}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-accent text-on-accent hover:bg-accent/90 inline-flex h-10 items-center gap-2 rounded-sm px-4 font-mono text-sm font-medium transition-colors active:scale-95"
          >
            <Lightbulb aria-hidden className="size-4" />
            {t('roadmap.suggest')}
            <span className="sr-only">({t('resources.opensInNewTab')})</span>
          </a>
        )}
      </header>

      {roadmap.isPending ? (
        <LoadingState label={t('roadmap.loading')} />
      ) : roadmap.isError ? (
        <MessageState
          title={t('errors.title')}
          body={describeApiError(roadmap.error, t)}
          action={<Button onClick={() => void roadmap.refetch()}>{t('actions.retry')}</Button>}
        />
      ) : (
        <>
          <ProgressStrip progress={progressOf(items)} />

          {tags.length > 1 && (
            <div role="group" aria-label={t('roadmap.filterByTag')} className="flex flex-wrap gap-1.5">
              <Chip
                pressed={tag === undefined}
                className="h-7 px-2.5"
                onClick={() => {
                  setTag(undefined);
                }}
              >
                {t('roadmap.allTags')}
              </Chip>
              {tags.map((entry) => (
                <Chip
                  key={entry}
                  pressed={tag === entry}
                  className="h-7 px-2.5"
                  onClick={() => {
                    setTag(tag === entry ? undefined : entry);
                  }}
                >
                  #{entry}
                </Chip>
              ))}
            </div>
          )}

          {vote.isError && <Alert tone="danger">{describeApiError(vote.error, t)}</Alert>}

          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
            {roadmapStatuses.map((status) => (
              <Column
                key={status}
                status={status}
                items={groups[status]}
                voted={voted}
                busy={busy}
                onVote={onVote}
                onTag={setTag}
              />
            ))}
          </div>

          <Text muted className="max-w-2xl text-xs">
            {t('roadmap.votesNote')}{' '}
            <Link to="/privacy" className="hover:text-ink underline underline-offset-4">
              {t('footer.privacyLink')}
            </Link>
          </Text>
        </>
      )}
    </div>
  );
}

function ProgressStrip({ progress }: { progress: Progress }) {
  const { t } = useTranslation();
  // Shipped first: the strip reads left to right as "how far along are we".
  const order = [RoadmapStatus.Done, RoadmapStatus.InProgress, RoadmapStatus.Planned, RoadmapStatus.Idea];
  const summary = order
    .map((status) => `${String(progress.counts[status])} ${t(`roadmap.status.${status}.name`)}`)
    .join(', ');

  return (
    <section aria-label={t('roadmap.progress')} className="flex flex-col gap-3">
      <div role="img" aria-label={summary} className="bg-paper-sunken flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {order
          .filter((status) => progress.counts[status] > 0)
          .map((status) => (
            <span
              key={status}
              style={{ flexGrow: progress.counts[status] }}
              className={cx('min-w-2 transition-[flex-grow] duration-500', RoadmapStatusInfo[status].dot)}
            />
          ))}
      </div>
      <ul className="text-ink-muted flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs">
        {order.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span aria-hidden className={cx('size-2 rounded-full', RoadmapStatusInfo[status].dot)} />
            <span className="text-ink font-semibold">{progress.counts[status]}</span>
            {t(`roadmap.status.${status}.name`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface ColumnProps {
  status: RoadmapStatus;
  items: RoadmapItem[];
  voted: readonly string[];
  busy: string | undefined;
  onVote: (item: RoadmapItem, vote: boolean) => void;
  onTag: (tag: string) => void;
}

function Column({ status, items, voted, busy, onVote, onTag }: ColumnProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const { icon: Icon, tint } = RoadmapStatusInfo[status];
  const collapsible = status === RoadmapStatus.Done && items.length > DONE_PREVIEW;
  const shown = collapsible && !expanded ? items.slice(0, DONE_PREVIEW) : items;

  return (
    <section
      aria-labelledby={`roadmap-${status}`}
      className={cx('bg-paper-sunken flex flex-col gap-3 rounded-md p-3', mobileOrder[status])}
    >
      <header className="flex items-start gap-2.5 px-1 pt-1">
        <span aria-hidden className={cx('inline-flex size-8 shrink-0 items-center justify-center rounded-full', tint)}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 id={`roadmap-${status}`} className="flex items-center gap-2 leading-tight font-semibold tracking-tight">
            {t(`roadmap.status.${status}.name`)}
            <span className="text-ink-muted font-mono text-xs font-medium">{items.length}</span>
          </h2>
          <p className="text-ink-muted text-xs leading-snug">{t(`roadmap.status.${status}.hint`)}</p>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="text-ink-subtle px-2 pb-2 text-sm">{t('roadmap.emptyColumn')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {shown.map((item, index) => (
            <li key={item.slug}>
              <RoadmapCard
                item={item}
                index={index}
                voted={voted.includes(item.slug)}
                busy={busy === item.slug}
                onVote={onVote}
                onTag={onTag}
              />
            </li>
          ))}
        </ul>
      )}

      {collapsible && (
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={expanded}
          className="self-center"
          onClick={() => {
            setExpanded((current) => !current);
          }}
        >
          {expanded ? t('roadmap.showLess') : t('roadmap.showAll', { count: items.length })}
        </Button>
      )}
    </section>
  );
}
