import { ExternalLink, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { useContentSearch, useContentTechnology, useTechnologies } from '_api/hooks/content';
import { useResourceSearch } from '_api/hooks/resources';
import { ContentSort } from '_enums/Content/ContentSort';
import { ContentTopic } from '_enums/Content/ContentTopic';
import { FeedItem } from '_features/Discover/FeedItem';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { LoadingState, MessageState } from '_layout/states';
import { Container } from '_layout/page';
import { Badge, Chip, Eyebrow, Heading, Text } from '_ui';
import { useState } from 'react';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const READING = 6;
const RESOURCES = 8;

/**
 * Learn a technology, assembled from what the platform already knows: what to learn first and what comes next (the
 * taxonomy), curated documentation and references (the directory) and the best recent reading (discovered content).
 * Nothing here is written by hand, so it grows as sources and the directory do.
 */
export function LearnPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const raw = params.get('technology');
  const selected = raw && ID.test(raw) ? raw : undefined;
  const technologies = useTechnologies();
  const [now] = useState(() => new Date());

  useDocumentTitle(t('learn.name'));

  const choose = (id: string | undefined) => {
    setParams(id ? { technology: id } : {});
  };

  const withTopic = (topic: ContentTopic) => (technologies.data ?? []).filter((entry) => entry.topics.includes(topic));
  const groups = [
    { key: 'languages', entries: withTopic(ContentTopic.ProgrammingLanguages) },
    { key: 'frameworks', entries: withTopic(ContentTopic.Frameworks) },
  ];

  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow className="flex items-center gap-1.5">
          <GraduationCap aria-hidden className="text-accent-ink size-3.5" />
          {t('learn.eyebrow')}
        </Eyebrow>
        <Heading level={1}>{t('learn.name')}</Heading>
        <Text muted className="max-w-2xl">
          {t('learn.description')}
        </Text>
      </header>

      <section aria-label={t('learn.pick')} className="flex flex-col gap-4">
        {technologies.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : technologies.isError ? (
          <MessageState title={t('errors.title')} body={t('learn.error')} />
        ) : (
          groups.map(({ key, entries }) => (
            <div
              key={key}
              role="group"
              aria-label={t(`learn.groups.${key}`)}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-ink-muted w-32 text-sm">{t(`learn.groups.${key}`)}</span>
              {entries.map((entry) => (
                <Chip
                  key={entry.id}
                  pressed={selected === entry.id}
                  onClick={() => {
                    choose(selected === entry.id ? undefined : entry.id);
                  }}
                >
                  {entry.name}
                </Chip>
              ))}
            </div>
          ))
        )}
      </section>

      {selected ? <Selected id={selected} now={now} onSelect={choose} /> : <Text muted>{t('learn.start')}</Text>}
    </Container>
  );
}

function Selected({ id, now, onSelect }: { id: string; now: Date; onSelect: (id: string) => void }) {
  const { t } = useTranslation();
  const technology = useContentTechnology(id);
  const name = technology.data?.name;
  // The directory matches names, tags and descriptions, so the name finds documentation tagged or titled with it.
  const resources = useResourceSearch({ q: name }, name !== undefined);
  const reading = useContentSearch({ technology: id, sort: ContentSort.Top, per_page: READING });

  if (technology.isError) {
    return <MessageState title={t('learn.unknownTitle')} body={t('discover.technology.unknown', { id })} />;
  }

  if (!technology.data) {
    return <LoadingState label={t('discover.loading')} />;
  }

  const { data } = technology;
  const before = [...data.builds_on].reverse();
  const found = resources.data?.pages[0]?.data.slice(0, RESOURCES) ?? [];
  const items = reading.data?.pages[0]?.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="learn-path" className="flex flex-col gap-3">
        <Heading level={2} id="learn-path">
          {t('learn.path.title', { name: data.name })}
        </Heading>
        <ol className="flex flex-wrap items-center gap-2">
          {before.map((step) => (
            <li key={step.id} className="flex items-center gap-2">
              <Chip
                pressed={false}
                onClick={() => {
                  onSelect(step.id);
                }}
              >
                {step.name}
              </Chip>
              <span aria-hidden className="text-ink-subtle">
                ›
              </span>
            </li>
          ))}
          <li aria-current="step">
            <Badge tone="accent" className="px-2.5 py-1 text-sm">
              {data.name}
            </Badge>
          </li>
        </ol>
        <p className="text-ink-muted text-sm">
          {before.length > 0
            ? t('learn.path.before', { names: before.map((step) => step.name).join(' › ') })
            : t('learn.path.firstStep')}
        </p>
        {data.built_on_it.length > 0 && (
          <div role="group" aria-label={t('learn.path.next')} className="flex flex-wrap items-center gap-1.5">
            <span className="text-ink-muted text-sm">{t('learn.path.next')}</span>
            {data.built_on_it.map((next) => (
              <Chip
                key={next.id}
                pressed={false}
                className="h-7 px-2.5"
                onClick={() => {
                  onSelect(next.id);
                }}
              >
                {next.name}
              </Chip>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="learn-resources" className="flex flex-col gap-3">
        <Heading level={2} id="learn-resources">
          {t('learn.resources.title')}
        </Heading>
        {resources.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : found.length === 0 ? (
          <Text muted>{t('learn.resources.none', { name: data.name })}</Text>
        ) : (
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
        )}
      </section>

      <section aria-labelledby="learn-reading" className="flex flex-col gap-3">
        <Heading level={2} id="learn-reading">
          {t('learn.reading.title')}
        </Heading>
        {reading.isPending ? (
          <LoadingState label={t('discover.loading')} />
        ) : items.length === 0 ? (
          <Text muted>{t('learn.reading.none', { name: data.name })}</Text>
        ) : (
          <>
            <ul>
              {items.map((item) => (
                <FeedItem
                  key={item.id}
                  item={item}
                  now={now}
                  activeTopics={[]}
                  onTopic={() => undefined}
                  onTechnology={onSelect}
                />
              ))}
            </ul>
            <Link
              to={`/discover?technology=${id}`}
              className="text-ink-muted hover:text-ink text-sm underline underline-offset-4"
            >
              {t('learn.reading.more')}
            </Link>
          </>
        )}
      </section>

      {data.related.length > 0 && (
        <section aria-labelledby="learn-related" className="flex flex-col gap-3">
          <Heading level={2} id="learn-related">
            {t('learn.related')}
          </Heading>
          <div className="flex flex-wrap gap-1.5">
            {data.related.map((entry) => (
              <Chip
                key={entry.id}
                pressed={false}
                className="h-7 px-2.5"
                onClick={() => {
                  onSelect(entry.id);
                }}
              >
                {entry.name}
              </Chip>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
