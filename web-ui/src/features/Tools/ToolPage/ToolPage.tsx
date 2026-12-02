import { Suspense, useEffect } from 'react';
import { ChevronRight, ExternalLink, Pin, PinOff, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { ProcessingBadge } from '_features/Catalog/ProcessingBadge';
import { IntegrationPanel } from '_features/Integration/IntegrationPanel';
import { ToolProvider } from '_features/Tools/ToolContext';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { categoryPath, toolsPath } from '_hooks/app/links';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { useOnlineStatus } from '_hooks/app/useOnlineStatus';
import { ErrorBoundary } from '_layout/error-boundary';
import { LoadingState, MessageState } from '_layout/states';
import { useIsPinned, useUsage } from '_state/usage-context';
import { Alert, Button, Eyebrow, Heading, Text } from '_ui';

export function ToolPage({ tool }: { tool: ToolManifest }) {
  const { t } = useTranslation();
  const { t: tt } = useTranslation(toolNamespace(tool.id));
  const { recordToolOpen, togglePin } = useUsage();
  const pinned = useIsPinned(tool.id);
  const ToolComponent = tool.component;
  const Icon = tool.icon;
  const PinIcon = pinned ? PinOff : Pin;
  const online = useOnlineStatus();

  useDocumentTitle(tt('name'));

  useEffect(() => {
    recordToolOpen(tool.id);
  }, [recordToolOpen, tool.id]);

  return (
    <ToolProvider tool={tool}>
      <article className="flex flex-col gap-8 py-8 sm:py-10">
        <header className="reveal flex flex-col gap-4">
          <nav aria-label={t('nav.breadcrumb')}>
            <ol className="text-ink-subtle flex flex-wrap items-center gap-1 font-mono text-xs">
              <li>
                <Link to={toolsPath} className="hover:text-ink">
                  {t('nav.allTools')}
                </Link>
              </li>
              <li aria-hidden>
                <ChevronRight className="size-3" />
              </li>
              <li>
                <Link to={categoryPath(tool.category)} className="hover:text-ink">
                  {t(`categories.${tool.category}.name`)}
                </Link>
              </li>
            </ol>
          </nav>
          <div className="flex items-start gap-4">
            <span className="bg-accent-soft text-accent-ink hidden size-12 shrink-0 items-center justify-center rounded-md sm:flex">
              <Icon aria-hidden className="size-6" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <Heading level={1}>{tt('name')}</Heading>
                <Button
                  size="sm"
                  aria-pressed={pinned}
                  onClick={() => {
                    togglePin(tool.id);
                  }}
                >
                  <PinIcon
                    key={String(pinned)}
                    aria-hidden
                    className={pinned ? 'animate-wiggle text-accent-ink size-3.5' : 'size-3.5'}
                  />
                  {t(pinned ? 'tool.pinned' : 'tool.pin')}
                </Button>
              </div>
              <Text muted className="max-w-2xl">
                {tt('description')}
              </Text>
              <p className="text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                <ProcessingBadge processing={tool.processing} />
                {t(`processing.${tool.processing}.description`)}
              </p>
            </div>
          </div>
        </header>

        <div className="flex min-w-0 flex-col gap-4">
          {!online && tool.processing === ToolProcessing.Server && <Alert tone="warn">{t('tool.offline')}</Alert>}
          <ErrorBoundary
            fallback={(reset) => (
              <MessageState
                title={t('errors.title')}
                body={t('errors.body')}
                action={
                  <Button onClick={reset}>
                    <RotateCcw aria-hidden className="size-4" />
                    {t('actions.retry')}
                  </Button>
                }
              />
            )}
          >
            <Suspense fallback={<LoadingState label={t('tool.loading')} />}>
              <ToolComponent />
            </Suspense>
          </ErrorBoundary>
        </div>

        <IntegrationPanel toolId={tool.id} />

        <details className="group text-sm">
          <summary className="text-ink-muted hover:text-ink flex w-fit cursor-pointer list-none items-center gap-1 font-mono text-xs [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
            {t('tool.about')}
          </summary>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <section className="flex flex-col gap-2">
              <Eyebrow>{t('tool.tags')}</Eyebrow>
              <ul className="flex flex-wrap gap-1.5">
                {tool.tags.map((tag) => (
                  <li key={tag} className="bg-paper-sunken rounded-sm px-1.5 py-0.5 font-mono text-xs">
                    {tag}
                  </li>
                ))}
              </ul>
            </section>
            {tool.references && tool.references.length > 0 && (
              <section className="flex flex-col gap-2">
                <Eyebrow>{t('tool.references')}</Eyebrow>
                <ul className="flex flex-col gap-1">
                  {tool.references.map((reference) => (
                    <li key={reference.url}>
                      <a
                        href={reference.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-accent-ink inline-flex items-center gap-1 font-mono text-xs underline underline-offset-4"
                      >
                        {reference.label}
                        <ExternalLink aria-hidden className="size-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </details>
      </article>
    </ToolProvider>
  );
}
