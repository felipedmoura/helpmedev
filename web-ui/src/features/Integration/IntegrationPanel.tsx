import { lazy, Suspense, useState } from 'react';
import { ChevronRight, Plug } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { LoadingState } from '_layout/states';
import { Badge } from '_ui';

import { laravelSnippets } from './laravel';
import { ServerIntegration } from './ServerIntegration';
import { serverEndpoints } from './endpoints';

// Loaded only when someone opens the panel: it carries the whole agent catalog.
const LocalIntegration = lazy(() => import('./LocalIntegration'));

/**
 * "Use it in your system": how to call the tool from your own code. Server tools show their REST contract; tools
 * that run in the browser show the package, CLI and MCP equivalent and the Laravel snippet when there is one.
 */
export function IntegrationPanel({ toolId }: { toolId: string }) {
  const { t } = useTranslation('integration');
  const [opened, setOpened] = useState(false);
  const isServer = toolId in serverEndpoints;
  const hasLaravel = toolId in laravelSnippets;

  return (
    <details
      className="group border-line rounded-md border"
      onToggle={(event) => {
        if (event.currentTarget.open) {
          setOpened(true);
        }
      }}
    >
      <summary className="hover:bg-paper-sunken flex cursor-pointer list-none items-center gap-2.5 rounded-md px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="text-ink-muted size-4 transition-transform group-open:rotate-90" />
        <Plug aria-hidden className="text-accent-ink size-4" />
        {t('title')}
        <span className="ml-auto flex gap-1.5">
          {isServer && <Badge tone="accent">{t('kind.server')}</Badge>}
          {hasLaravel && <Badge tone="muted">{t('kind.laravel')}</Badge>}
        </span>
      </summary>
      {opened && (
        <div className="border-line border-t p-4 sm:p-5">
          {isServer ? (
            <ServerIntegration toolId={toolId} />
          ) : (
            <Suspense fallback={<LoadingState label={t('loading')} />}>
              <LocalIntegration toolId={toolId} />
            </Suspense>
          )}
        </div>
      )}
    </details>
  );
}
