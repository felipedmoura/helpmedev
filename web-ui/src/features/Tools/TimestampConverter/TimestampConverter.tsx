import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import { parseTimestamp, timestampViews, type TimestampViews } from '_features/Tools/TimestampConverter/timestamp';
import { ToolToolbar } from '_layout/tool';
import { Button, CopyButton, Field, Input, Output } from '_ui';

const ROWS: (keyof TimestampViews)[] = ['seconds', 'milliseconds', 'iso', 'rfc7231', 'local', 'relative'];

/** Re-renders every second so "now" and relative times stay current. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  return now;
}

export default function TimestampConverter() {
  const { t } = useToolTranslation();
  const { i18n } = useTranslation();
  const now = useNow();
  const initial = useInitialInput();
  const [input, setInput] = useState(() => initial ?? String(Math.floor(Date.now() / 1000)));
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const parsed = useMemo(() => parseTimestamp(input), [input]);
  const views = parsed.ok ? timestampViews(parsed.date, i18n.resolvedLanguage, undefined, now) : null;

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar className="items-start">
        <div className="min-w-64 flex-1">
          <Field
            label={t('input')}
            hint={parsed.ok ? t(`detected.${parsed.source}`) : t('hint')}
            error={input.trim() && !parsed.ok ? t('invalid') : undefined}
          >
            {(props) => (
              <Input
                {...props}
                value={input}
                placeholder="1700000000 · 2024-02-29T12:00:00Z"
                autoComplete="off"
                onChange={(e) => {
                  setInput(e.target.value);
                }}
              />
            )}
          </Field>
        </div>
        <Button
          variant="primary"
          className="mt-[22px]"
          onClick={() => {
            setInput(String(Math.floor(Date.now() / 1000)));
          }}
        >
          <Clock aria-hidden className="size-4" />
          {t('now')}
        </Button>
      </ToolToolbar>

      <p className="text-ink-muted font-mono text-xs" aria-live="off">
        {t('currentUnix')}: <span className="text-ink font-semibold">{Math.floor(now / 1000)}</span> · {t('timeZone')}:{' '}
        {timeZone}
      </p>

      {views && (
        <section aria-label={t('results')} className="bg-paper-raised rounded-md">
          {ROWS.map((row, rowIndex) => (
            <div
              key={row}
              style={{ '--i': rowIndex } as CSSProperties}
              className="reveal border-line flex flex-col gap-1 border-t px-3 py-2.5 first:border-t-0 sm:flex-row sm:items-center sm:gap-4"
            >
              <span className="text-ink-muted w-44 shrink-0 font-mono text-xs font-medium">{t(`views.${row}`)}</span>
              <Output aria-label={t(`views.${row}`)} className="flex-1">
                {views[row]}
              </Output>
              <CopyButton value={views[row]} variant="ghost" className="self-start sm:self-auto" />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
