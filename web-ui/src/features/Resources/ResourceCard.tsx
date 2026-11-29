import { ExternalLink, GitBranch, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { ExternalResource } from '_models/ExternalResource';
import { useFavorites } from '_state/useFavorites';
import { Badge } from '_ui';
import { cx } from '_utils/cx';

export function ResourceCard({ resource, onTag }: { resource: ExternalResource; onTag: (tag: string) => void }) {
  const { t } = useTranslation();
  const { favorites, toggle } = useFavorites();
  const favorite = favorites.includes(resource.slug);

  return (
    <li className="bg-paper-raised flex h-full flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="muted">{t(`resources.kinds.${resource.kind}`)}</Badge>
        {resource.featured && <Badge tone="accent">{t('resources.featured')}</Badge>}
        <button
          type="button"
          aria-pressed={favorite}
          aria-label={t(favorite ? 'resources.unfavorite' : 'resources.favorite', { name: resource.name })}
          title={t(favorite ? 'resources.unfavorite' : 'resources.favorite', { name: resource.name })}
          onClick={() => {
            toggle(resource.slug);
          }}
          className="text-ink-subtle hover:text-accent-ink ml-auto cursor-pointer rounded-sm p-0.5"
        >
          <Star aria-hidden className={cx('size-4', favorite && 'fill-accent text-accent')} />
        </button>
      </div>
      <h3 className="leading-tight font-semibold tracking-tight">
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-accent-ink inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
        >
          {resource.name}
          <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          <span className="sr-only">({t('resources.opensInNewTab')})</span>
        </a>
      </h3>
      <p className="text-ink-muted flex-1 text-sm leading-snug">{resource.description}</p>
      {resource.tags.length > 0 && (
        <ul aria-label={t('resources.tags')} className="flex flex-wrap gap-1.5">
          {resource.tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={() => {
                  onTag(tag);
                }}
                className="bg-paper-sunken hover:text-accent-ink cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-xs"
              >
                #{tag}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(resource.repository_url ?? resource.license) && (
        <div className="text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
          {resource.repository_url && (
            <a
              href={resource.repository_url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink inline-flex items-center gap-1 underline underline-offset-4"
            >
              <GitBranch aria-hidden className="size-3.5" />
              {t('resources.repository')}
            </a>
          )}
          {resource.license && (
            <span>
              {t('resources.license')}: {resource.license}
            </span>
          )}
        </div>
      )}
    </li>
  );
}
