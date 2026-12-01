import { useState } from 'react';
import { Check, ChevronRight, Circle, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { semanticSearchAvailable } from '_config';
import { useSearchSettings } from '_state/useSearchSettings';
import { Alert, Badge, Button, Checkbox, Text } from '_ui';
import { cx } from '_utils/cx';

import { semanticEngine } from './semantic/engine';
import { removeModel } from './semantic/download';
import { downloadMegabytes, downloadSteps, semanticModel, type DownloadStep } from './semantic/model';
import { useSemanticState } from './semantic/useSemanticEngine';

/** Opt-in for semantic search: what it does, what it costs, its progress, and how to take it back. */
export function SemanticSearchControl() {
  const { t } = useTranslation();
  const { settings, update } = useSearchSettings();
  const state = useSemanticState();
  const [removing, setRemoving] = useState(false);

  if (!semanticSearchAvailable) {
    return null;
  }

  const megabytes = downloadMegabytes();
  const percent =
    state.status === 'starting' && state.total > 0 ? Math.min(100, Math.round((state.loaded / state.total) * 100)) : 0;

  return (
    <section
      aria-labelledby="semantic-search"
      className="bg-paper-sunken border-line flex flex-col gap-3 rounded-md border px-4 py-3 text-sm"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="bg-accent-soft text-accent-ink flex size-8 shrink-0 items-center justify-center rounded-md">
          <Sparkles aria-hidden className="size-4" />
        </span>
        <h2 id="semantic-search" className="sr-only">
          {t('search.semantic.title')}
        </h2>
        <Checkbox
          label={t('search.semantic.toggle', { size: megabytes })}
          checked={settings.semantic}
          onChange={(event) => {
            update({ semantic: event.target.checked });
          }}
        />
        {state.status === 'ready' && <Badge tone="ok">{t('search.semantic.ready')}</Badge>}
      </div>

      {!settings.semantic && (
        <Text muted className="text-xs">
          {t('search.semantic.hint', { size: megabytes })}
        </Text>
      )}

      {settings.semantic && state.status === 'starting' && (
        <DownloadProgress loaded={state.loaded} total={state.total} percent={percent} />
      )}

      {settings.semantic && state.status === 'error' && (
        <Alert tone="danger">
          <span>{t(`search.semantic.error_${state.reason}`)}</span>{' '}
          {state.reason !== 'unsupported' && state.reason !== 'unavailable' && state.reason !== 'insecure' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                semanticEngine.stop();
                semanticEngine.start();
              }}
            >
              {t('search.semantic.retry')}
            </Button>
          )}
        </Alert>
      )}

      {state.status === 'ready' && (
        <details className="group">
          <summary className="text-ink-muted hover:text-ink flex w-fit cursor-pointer list-none items-center gap-1.5 text-xs font-medium select-none [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
            {t('search.semantic.details', { size: megabytes })}
          </summary>
          <ol className="mt-3 flex flex-col gap-2">
            {downloadSteps().map((step) => (
              <StepRow key={step.id} step={step} loaded={semanticModel.totalBytes} />
            ))}
          </ol>
        </details>
      )}

      {state.status === 'ready' && (
        <div className="flex flex-wrap items-center gap-3">
          <Text muted className="text-xs">
            {t('search.semantic.local')}
          </Text>
          <Button
            size="sm"
            variant="ghost"
            disabled={removing}
            onClick={() => {
              setRemoving(true);
              update({ semantic: false });
              semanticEngine.stop();
              void removeModel().finally(() => {
                setRemoving(false);
              });
            }}
          >
            {t('search.semantic.remove')}
          </Button>
        </div>
      )}
    </section>
  );
}

const formatMegabytes = (bytes: number): string => {
  const value = bytes / 1e6;

  return (value < 10 ? value.toFixed(1) : String(Math.round(value))).replace(/\.0$/u, '');
};

/** A full-width bar plus one row per download, so the person sees what is being fetched and what is left. */
function DownloadProgress({ loaded, total, percent }: { loaded: number; total: number; percent: number }) {
  const { t } = useTranslation();
  const steps = downloadSteps();

  return (
    <div className="flex w-full flex-col gap-3" aria-live="polite">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-ink font-medium">
            {total > 0 ? t('search.semantic.downloadingTitle') : t('search.semantic.preparing')}
          </span>
          {total > 0 && (
            <span className="text-ink-muted font-mono text-xs tabular-nums">
              {t('search.semantic.downloading', {
                loaded: formatMegabytes(loaded),
                total: formatMegabytes(total),
                percent,
              })}
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={t('search.semantic.progress', { percent })}
          className="bg-line/60 relative h-2.5 w-full overflow-hidden rounded-full"
        >
          <div
            className={cx(
              'bg-accent h-full rounded-full transition-[width] duration-300 ease-out',
              total === 0 && 'w-1/3 animate-pulse',
            )}
            style={total > 0 ? { width: `${String(percent)}%` } : undefined}
          />
        </div>
      </div>

      <ol className="flex flex-col gap-2">
        {steps.map((step) => (
          <StepRow key={step.id} step={step} loaded={loaded} />
        ))}
      </ol>

      <p className="text-ink-muted flex items-center gap-1.5 text-xs">
        <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
        {t('search.semantic.integrity')}
      </p>
    </div>
  );
}

function StepRow({ step, loaded }: { step: DownloadStep; loaded: number }) {
  const { t } = useTranslation();
  const done = loaded >= step.offset + step.size;
  const active = !done && loaded > step.offset;
  const fraction = done ? 1 : Math.max(0, Math.min(1, (loaded - step.offset) / step.size));

  return (
    <li className={cx('flex items-start gap-3', !done && !active && 'opacity-60')}>
      <span className="mt-0.5 shrink-0">
        {done ? (
          <Check aria-hidden className="text-ok size-4" />
        ) : active ? (
          <Loader2 aria-hidden className="text-accent-ink size-4 animate-spin" />
        ) : (
          <Circle aria-hidden className="text-ink-subtle size-4" />
        )}
        <span className="sr-only">{t(`search.semantic.step_${done ? 'done' : active ? 'active' : 'pending'}`)}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-ink text-sm font-medium">{t(`search.semantic.steps.${step.id}.name`)}</span>
          <span className="text-ink-muted font-mono text-xs tabular-nums">
            {active ? `${formatMegabytes(fraction * step.size)} / ` : ''}
            {formatMegabytes(step.size)} MB
          </span>
        </div>
        <span className="text-ink-muted text-xs">{t(`search.semantic.steps.${step.id}.description`)}</span>
        <span className="text-ink-subtle font-mono text-[11px] break-all">{step.files.join(' · ')}</span>
        {active && (
          <div className="bg-line/60 h-1 w-full overflow-hidden rounded-full">
            <div
              className="bg-accent/70 h-full rounded-full transition-[width] duration-300"
              style={{ width: `${String(Math.round(fraction * 100))}%` }}
            />
          </div>
        )}
      </div>
    </li>
  );
}
