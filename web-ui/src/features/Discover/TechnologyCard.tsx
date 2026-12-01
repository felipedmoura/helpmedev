import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useContentTechnology } from '_api/hooks/content';
import type { ContentTopic } from '_enums/Content/ContentTopic';
import { Button, Chip } from '_ui';

/**
 * Where a technology sits: what it builds on, what builds on it, what is mentioned alongside it. Every name is a way
 * to move to the next technology, so the feed can be explored by relationship instead of keyword.
 */
export function TechnologyCard({
  id,
  onSelect,
  onTopic,
  onClear,
}: {
  id: string;
  onSelect: (id: string) => void;
  onTopic: (topic: ContentTopic) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const technology = useContentTechnology(id);

  if (technology.isError) {
    return (
      <div className="bg-paper-raised flex items-center justify-between gap-3 rounded-md p-4 text-sm">
        <span>{t('discover.technology.unknown', { id })}</span>
        <Button size="sm" variant="ghost" onClick={onClear}>
          {t('discover.technology.clear')}
        </Button>
      </div>
    );
  }

  if (!technology.data) {
    return null;
  }

  const { data } = technology;
  const path = [...data.builds_on].reverse();

  return (
    <section aria-label={t('discover.technology.label')} className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">
          {path.map((ancestor) => (
            <span key={ancestor.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(ancestor.id);
                }}
                className="text-ink-muted hover:text-accent-ink cursor-pointer underline-offset-4 hover:underline"
              >
                {ancestor.name}
              </button>
              <span aria-hidden className="text-ink-subtle px-1.5">
                ›
              </span>
              <span className="sr-only">{t('discover.technology.buildsOn')}</span>
            </span>
          ))}
          {data.name}
        </h2>
        <Button size="sm" variant="ghost" onClick={onClear}>
          <X aria-hidden className="size-4" />
          {t('discover.technology.clear')}
        </Button>
      </div>

      <p className="text-ink-muted font-mono text-xs">{t('discover.technology.items', { count: data.items_30d })}</p>

      {data.topics.length > 0 && (
        <ul aria-label={t('discover.topics.label')} className="flex flex-wrap gap-1.5">
          {data.topics.map((topic) => (
            <li key={topic.id}>
              <button
                type="button"
                onClick={() => {
                  onTopic(topic.id);
                }}
                className="bg-paper-sunken hover:text-accent-ink cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-xs"
              >
                {t(`content.topics.${topic.id}`)}
              </button>
            </li>
          ))}
        </ul>
      )}

      {[
        { key: 'builtOnIt', entries: data.built_on_it },
        { key: 'related', entries: data.related },
      ].map(
        ({ key, entries }) =>
          entries.length > 0 && (
            <div
              key={key}
              role="group"
              aria-label={t(`discover.technology.${key}`)}
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="text-ink-muted text-sm">{t(`discover.technology.${key}`)}</span>
              {entries.map((entry) => (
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
          ),
      )}
    </section>
  );
}
