import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useContentSources } from '_api/hooks/content';
import { Badge, type BadgeTone } from '_ui';

const tones: Record<string, BadgeTone> = { healthy: 'ok', degraded: 'warn', failing: 'danger', unknown: 'muted' };

/**
 * Transparency: where the content comes from and whether each source is working. Loaded only when opened, so it costs
 * nothing for people who do not ask.
 */
export function SourcesNote() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const sources = useContentSources(open);

  return (
    <details
      className="text-ink-muted text-sm"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary className="hover:text-ink cursor-pointer underline-offset-4 hover:underline">
        {t('discover.sources.summary')}
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <p>{t('discover.sources.intro')}</p>
        {sources.isPending && open && <p>{t('discover.loading')}</p>}
        {sources.isError && <p>{t('discover.sources.error')}</p>}
        {sources.data && (
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {sources.data.map((source) => (
              <li key={source.slug} className="flex items-center justify-between gap-2">
                <a
                  href={source.homepage_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-ink truncate underline underline-offset-4"
                >
                  {source.name}
                </a>
                <span className="flex shrink-0 items-center gap-2 font-mono text-xs">
                  {source.published_items}
                  <Badge tone={tones[source.health] ?? 'muted'}>{t(`discover.sources.health.${source.health}`)}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
