import { Suspense } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ProcessingBadge } from '_features/Catalog/ProcessingBadge';
import { ToolProvider } from '_features/Tools/ToolContext';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { categoryPath, homePath } from '_hooks/app/links';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { ErrorBoundary } from '_layout/error-boundary';
import { LoadingState, MessageState } from '_layout/states';
import { Button, Eyebrow, Heading, Paper, Text } from '_ui';

export function ToolPage({ tool }: { tool: ToolManifest }) {
  const { t } = useTranslation();
  const { t: tt } = useTranslation(toolNamespace(tool.id));
  const ToolComponent = tool.component;
  const Icon = tool.icon;

  useDocumentTitle(tt('name'));

  return (
    <ToolProvider tool={tool}>
      <article className="flex flex-col gap-8 py-8 sm:py-12">
        <header className="reveal flex flex-col gap-4">
          <nav aria-label={t('nav.breadcrumb')}>
            <ol className="text-ink-muted flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <li>
                <Link to={homePath} className="hover:text-ink">
                  {t('nav.allTools')}
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li>
                <Link to={categoryPath(tool.category)} className="hover:text-ink">
                  {t(`categories.${tool.category}.name`)}
                </Link>
              </li>
            </ol>
          </nav>
          <div className="flex items-start gap-4">
            <span className="border-line-strong bg-accent text-on-accent shadow-tag hidden size-14 shrink-0 items-center justify-center rounded-sm border-[1.5px] sm:flex">
              <Icon aria-hidden className="size-6" />
            </span>
            <div className="flex flex-col gap-2">
              <Heading level={1} className="sm:text-5xl">
                {tt('name')}
              </Heading>
              <Text muted className="max-w-2xl">
                {tt('description')}
              </Text>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
          <Paper raised className="min-w-0 p-4 sm:p-6">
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
          </Paper>

          <aside className="flex flex-col gap-6 text-sm">
            <section className="flex flex-col gap-2">
              <Eyebrow>{t('tool.privacy')}</Eyebrow>
              <ProcessingBadge processing={tool.processing} className="self-start" />
              <Text muted className="text-sm">
                {t(`processing.${tool.processing}.description`)}
              </Text>
            </section>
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
          </aside>
        </div>
      </article>
    </ToolProvider>
  );
}
