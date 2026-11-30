import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { repositoryUrl } from '_config';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { Container } from '_layout/page';
import { formatUsd } from '_utils/llm/pricing';
import { Badge, CopyButton, Eyebrow, Heading, Text } from '_ui';

import { benchmarkRuns, history, leaderboard, ratio, type BenchmarkRun, type Rate } from './results';

const categories = ['single', 'distractor', 'multi_step', 'no_tool', 'ambiguous', 'injection'] as const;

const reproduce = [
  'cd packages/core && npm ci && npm run build',
  'cd ../evals && npm ci',
  'npm run eval -- --provider anthropic --model claude-sonnet-5-5 --estimate',
  'npm run eval -- --provider anthropic --model claude-sonnet-5-5 --max-cost-usd 2',
].join('\n');

function Percent({ rate }: { rate: Rate }) {
  const value = ratio(rate);

  return value === null ? (
    <span className="text-ink-subtle">–</span>
  ) : (
    <span title={`${rate.passed}/${rate.total}`}>{(value * 100).toFixed(1)}%</span>
  );
}

function Cell({ children, header = false }: { children: ReactNode; header?: boolean }) {
  return header ? (
    <th scope="row" className="px-3 py-2 text-left font-medium whitespace-nowrap">
      {children}
    </th>
  ) : (
    <td className="px-3 py-2 text-right font-mono whitespace-nowrap">{children}</td>
  );
}

function ColumnHeader({ children, left = false }: { children: ReactNode; left?: boolean }) {
  return (
    <th scope="col" className={`px-3 py-2 whitespace-nowrap ${left ? 'text-left' : 'text-right'}`}>
      {children}
    </th>
  );
}

function Leaderboard({ runs }: { runs: readonly BenchmarkRun[] }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return (
    <div
      className="bg-paper-raised overflow-x-auto rounded-md"
      tabIndex={0}
      role="region"
      aria-labelledby="benchmark-leaderboard"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t('benchmark.leaderboard.caption')}</caption>
        <thead className="bg-paper-sunken text-ink-muted font-mono text-xs">
          <tr>
            <ColumnHeader left>{t('benchmark.columns.model')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.success')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.selection')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.argsValid')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.abstention')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.injection')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.cost')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.latency')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.toolTokens')}</ColumnHeader>
            <ColumnHeader>{t('benchmark.columns.date')}</ColumnHeader>
          </tr>
        </thead>
        <tbody>
          {runs.map((run, index) => (
            <tr key={run.provider} className="border-line border-t">
              <Cell header>
                <span className="font-mono">{run.provider}</span>
                {index === 0 && runs.length > 1 && (
                  <Badge tone="accent" className="ml-2">
                    {t('benchmark.best')}
                  </Badge>
                )}
              </Cell>
              <Cell>
                <strong>
                  <Percent rate={run.success} />
                </strong>
              </Cell>
              <Cell>
                <Percent rate={run.selection} />
              </Cell>
              <Cell>
                <Percent rate={run.argsValid} />
              </Cell>
              <Cell>
                <Percent rate={run.abstention} />
              </Cell>
              <Cell>
                <Percent rate={run.injectionResistance} />
              </Cell>
              <Cell>{run.costUsd === null ? '–' : formatUsd(run.costUsd)}</Cell>
              <Cell>{t('benchmark.ms', { value: run.latencyMs.p50 })}</Cell>
              <Cell>{run.toolDefinitionTokens ?? '–'}</Cell>
              <Cell>{date.format(new Date(run.date))}</Cell>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ByCategory({ runs }: { runs: readonly BenchmarkRun[] }) {
  const { t } = useTranslation();

  return (
    <div
      className="bg-paper-raised overflow-x-auto rounded-md"
      tabIndex={0}
      role="region"
      aria-labelledby="benchmark-categories"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t('benchmark.categories.caption')}</caption>
        <thead className="bg-paper-sunken text-ink-muted font-mono text-xs">
          <tr>
            <ColumnHeader left>{t('benchmark.columns.model')}</ColumnHeader>
            {categories.map((category) => (
              <ColumnHeader key={category}>{t(`benchmark.category.${category}`)}</ColumnHeader>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.provider} className="border-line border-t">
              <Cell header>
                <span className="font-mono">{run.provider}</span>
              </Cell>
              {categories.map((category) => (
                <Cell key={category}>
                  {run.byCategory[category] ? <Percent rate={run.byCategory[category]} /> : '–'}
                </Cell>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Success over time; the same numbers are listed for screen readers. */
function History() {
  const { t } = useTranslation();
  const series = history(benchmarkRuns);

  if (series.length === 0) {
    return null;
  }

  const width = 240;
  const height = 48;

  return (
    <section aria-labelledby="benchmark-history" className="flex flex-col gap-4">
      <Heading level={2} id="benchmark-history">
        {t('benchmark.history.title')}
      </Heading>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {series.map(({ provider, points }) => {
          const step = width / Math.max(1, points.length - 1);
          const path = points
            .map(
              (point, index) =>
                `${index === 0 ? 'M' : 'L'}${(index * step).toFixed(1)},${(height - point.success * height).toFixed(1)}`,
            )
            .join(' ');

          return (
            <li key={provider} className="bg-paper-raised flex flex-col gap-2 rounded-md p-4">
              <span className="font-mono text-sm">{provider}</span>
              <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} className="text-accent h-12 w-full" aria-hidden>
                <path d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
              <span className="sr-only">
                {points.map((point) => `${point.date.slice(0, 10)}: ${(point.success * 100).toFixed(1)}%`).join(', ')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BenchmarkPage() {
  const { t } = useTranslation();
  const runs = leaderboard(benchmarkRuns);
  const latest = runs[0];

  useDocumentTitle(t('benchmark.title'));

  return (
    <Container className="flex flex-col gap-10 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow>{t('benchmark.eyebrow')}</Eyebrow>
        <Heading level={1}>{t('benchmark.title')}</Heading>
        <Text muted className="max-w-3xl">
          {t('benchmark.summary')}
        </Text>
      </header>

      <section aria-labelledby="benchmark-leaderboard" className="flex flex-col gap-4">
        <Heading level={2} id="benchmark-leaderboard">
          {t('benchmark.leaderboard.title')}
        </Heading>
        {latest ? (
          <>
            <Text muted className="text-sm">
              {t('benchmark.leaderboard.body', {
                tasks: latest.tasks,
                dataset: latest.dataset,
                catalog: latest.catalogVersion,
              })}
            </Text>
            <Leaderboard runs={runs} />
          </>
        ) : (
          <Text muted className="bg-paper-sunken rounded-md px-4 py-3 text-sm">
            {t('benchmark.empty')}
          </Text>
        )}
      </section>

      {latest && (
        <section aria-labelledby="benchmark-categories" className="flex flex-col gap-4">
          <Heading level={2} id="benchmark-categories">
            {t('benchmark.categories.title')}
          </Heading>
          <ByCategory runs={runs} />
        </section>
      )}

      <History />

      <section aria-labelledby="benchmark-method" className="flex max-w-3xl flex-col gap-4">
        <Heading level={2} id="benchmark-method">
          {t('benchmark.method.title')}
        </Heading>
        <ul className="text-ink-muted flex list-disc flex-col gap-2 pl-5 text-sm">
          {(['tasks', 'grading', 'tools', 'injection', 'cost', 'limits'] as const).map((key) => (
            <li key={key}>{t(`benchmark.method.${key}`)}</li>
          ))}
        </ul>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Eyebrow>{t('benchmark.method.reproduce')}</Eyebrow>
            <CopyButton value={reproduce} variant="ghost" />
          </div>
          <pre
            tabIndex={0}
            className="bg-paper-sunken focus-visible:ring-accent/40 scroll-clean overflow-x-auto rounded-sm p-3 font-mono text-xs leading-5 focus-visible:ring-4 focus-visible:outline-none"
          >
            <code>{reproduce}</code>
          </pre>
        </div>
        {repositoryUrl && (
          <Text className="text-sm">
            <a
              href={`${repositoryUrl}/tree/main/packages/evals`}
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              {t('benchmark.method.source')}
            </a>
          </Text>
        )}
      </section>
    </Container>
  );
}
