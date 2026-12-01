import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { semanticSearchAvailable } from '_config';
import { useSearchSettings } from '_state/useSearchSettings';
import { Alert, Badge, Button, Checkbox, Text } from '_ui';

import { semanticEngine } from './semantic/engine';
import { removeModel } from './semantic/download';
import { downloadMegabytes } from './semantic/model';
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
      className="bg-paper-sunken flex flex-col gap-2 rounded-md px-4 py-3 text-sm"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Sparkles aria-hidden className="text-accent-ink size-4 shrink-0" />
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
        <div className="flex flex-col gap-1" aria-live="polite">
          <progress
            className="w-full max-w-md"
            max={100}
            value={percent}
            aria-label={t('search.semantic.progress', { percent })}
          />
          <Text muted className="text-xs">
            {state.total > 0
              ? t('search.semantic.downloading', {
                  loaded: Math.round(state.loaded / 1e6),
                  total: Math.round(state.total / 1e6),
                })
              : t('search.semantic.preparing')}
          </Text>
        </div>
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
