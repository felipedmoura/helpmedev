import { useMemo, useState } from 'react';

import { ExplainButton } from '_features/Assistant/ExplainButton';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane } from '_layout/tool';
import { Badge, Button, Input, TextArea } from '_ui';

import { filterLogs, logLevels, parseLogs, topMessages, type LogLevel } from './logs';
import { LOGS_SAMPLE } from './logs.samples';

const PAGE = 300;

type Level = LogLevel | 'none';

const tones: Record<Level, 'muted' | 'neutral' | 'accent' | 'warn' | 'danger'> = {
  trace: 'muted',
  debug: 'muted',
  info: 'neutral',
  notice: 'accent',
  warn: 'warn',
  error: 'danger',
  fatal: 'danger',
  none: 'muted',
};

const preview = (value: unknown): string => {
  const text = typeof value === 'string' ? value : JSON.stringify(value);

  return text.length > 40 ? `${text.slice(0, 39)}…` : text;
};

export function LogViewer() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? LOGS_SAMPLE);
  const [hidden, setHidden] = useState<ReadonlySet<Level>>(new Set());
  const [text, setText] = useState('');
  const [field, setField] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const entries = useMemo(() => parseLogs(input), [input]);
  const counts = useMemo(() => {
    const result = new Map<Level, number>();

    for (const entry of entries) {
      result.set(entry.level ?? 'none', (result.get(entry.level ?? 'none') ?? 0) + 1);
    }

    return result;
  }, [entries]);
  const levels = useMemo(
    () => new Set<Level>([...logLevels, 'none' as const].filter((level) => !hidden.has(level))),
    [hidden],
  );
  const visible = useMemo(() => filterLogs(entries, { levels, text, field }), [entries, levels, text, field]);
  const top = useMemo(() => topMessages(visible), [visible]);
  const formats = [...new Set(entries.map((entry) => entry.format))];

  return (
    <div className="flex flex-col gap-5">
      <ToolPane
        title={t('logs')}
        actions={
          <>
            <ExplainButton kind="logs" text={input} />
            <HistoryMenu value={input} onRestore={setInput} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput(LOGS_SAMPLE);
              }}
            >
              {t('sample')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput('');
              }}
            >
              {t('clear')}
            </Button>
          </>
        }
      >
        <TextArea
          aria-label={t('logs')}
          value={input}
          onFileText={(value) => {
            setInput(value);
            setLimit(PAGE);
          }}
          spellCheck={false}
          placeholder={t('placeholder')}
          className="min-h-40 font-mono text-xs"
          onChange={(event) => {
            setInput(event.target.value);
          }}
        />
      </ToolPane>

      {entries.length > 0 && (
        <>
          <section aria-label={t('levels')} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[...logLevels, 'none' as const]
                .filter((level) => counts.has(level))
                .map((level) => (
                  <Button
                    key={level}
                    size="sm"
                    variant="ghost"
                    aria-pressed={!hidden.has(level)}
                    className={hidden.has(level) ? 'line-through opacity-50' : undefined}
                    onClick={() => {
                      const next = new Set(hidden);

                      if (next.has(level)) {
                        next.delete(level);
                      } else {
                        next.add(level);
                      }
                      setHidden(next);
                      setLimit(PAGE);
                    }}
                  >
                    <Badge tone={tones[level]}>{t(`level_${level}`)}</Badge>
                    <span className="font-mono text-xs">{counts.get(level)}</span>
                  </Button>
                ))}
              <span className="text-ink-muted ml-auto text-xs">
                {t('formats', { formats: formats.map((format) => t(`format_${format}`)).join(', ') })}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                aria-label={t('search')}
                placeholder={t('search')}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setLimit(PAGE);
                }}
              />
              <Input
                aria-label={t('fieldFilter')}
                placeholder={t('fieldPlaceholder')}
                value={field}
                className="font-mono"
                onChange={(event) => {
                  setField(event.target.value);
                  setLimit(PAGE);
                }}
              />
            </div>
          </section>

          {top.length > 1 && (
            <section aria-label={t('top')} className="flex flex-col gap-2">
              <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{t('top')}</h2>
              <ol className="flex flex-col gap-1 text-sm">
                {top.map((item) => (
                  <li key={item.message} className="flex items-center gap-2">
                    <span className="w-10 text-right font-mono text-xs">{item.count}×</span>
                    {item.level && <Badge tone={tones[item.level]}>{t(`level_${item.level}`)}</Badge>}
                    <button
                      type="button"
                      className="truncate text-left hover:underline"
                      onClick={() => {
                        setText(item.message);
                      }}
                    >
                      {item.message || '—'}
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-label={t('entries')} className="flex flex-col gap-1">
            <p className="text-ink-muted text-xs">
              {t('shown', { shown: Math.min(visible.length, limit), total: entries.length })}
            </p>
            {visible.slice(0, limit).map((entry) => {
              const fields = Object.entries(entry.fields);

              return (
                <details key={entry.line} className="bg-paper-raised rounded-md">
                  <summary className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-3 py-1.5 text-sm sm:grid-cols-[11rem_4.5rem_minmax(0,1fr)]">
                    <span className="text-ink-muted hidden truncate font-mono text-xs sm:block" title={entry.time}>
                      {entry.time ?? `#${entry.line}`}
                    </span>
                    <span>
                      <Badge tone={tones[entry.level ?? 'none']}>{t(`level_${entry.level ?? 'none'}`)}</Badge>
                    </span>
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="break-words">{entry.message || '—'}</span>
                      {fields.slice(0, 4).map(([key, value]) => (
                        <span key={key} className="text-ink-muted font-mono text-xs">
                          {key}={preview(value)}
                        </span>
                      ))}
                      {fields.length > 4 && (
                        <span className="text-ink-muted font-mono text-xs">+{fields.length - 4}</span>
                      )}
                      {entry.stack && <Badge tone="danger">{t('stack')}</Badge>}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-2 border-t border-current/10 px-3 py-3">
                    <p className="text-ink-muted font-mono text-xs">
                      {t('lineFormat', { line: entry.line, format: t(`format_${entry.format}`) })}
                    </p>
                    {fields.length > 0 && (
                      <pre className="bg-paper-sunken overflow-x-auto rounded-md p-3 font-mono text-xs" tabIndex={0}>
                        {JSON.stringify(entry.fields, null, 2)}
                      </pre>
                    )}
                    {entry.stack && (
                      <pre
                        className="bg-paper-sunken text-danger overflow-x-auto rounded-md p-3 font-mono text-xs"
                        tabIndex={0}
                      >
                        {entry.stack}
                      </pre>
                    )}
                  </div>
                </details>
              );
            })}
            {visible.length > limit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setLimit(visible.length);
                }}
              >
                {t('showAll', { count: visible.length })}
              </Button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
