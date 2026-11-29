import { useState } from 'react';
import type { TFunction } from 'i18next';

import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane } from '_layout/tool';
import { Alert, Button, Field, Input, Text } from '_ui';

import { explainField, nextRuns, parseCron, type CronField } from './cron';

const options: readonly OptionDef[] = [
  { kind: 'text', key: 'expression', label: 'expression', default: '*/15 9-17 * * 1-5' },
];
const presets = [
  '* * * * *',
  '*/5 * * * *',
  '0 * * * *',
  '0 0 * * *',
  '0 9 * * 1-5',
  '0 0 1 * *',
  '30 2 * * 0',
  '@weekly',
];

type Unit = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek';

function describe(field: CronField, unit: Unit, t: TFunction, language: string): string {
  const info = explainField(field);
  const name = (value: number): string => {
    if (unit === 'month') {
      return new Intl.DateTimeFormat(language, { month: 'long' }).format(new Date(2026, value - 1, 1));
    }
    if (unit === 'dayOfWeek') {
      return new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2026, 0, 4 + value));
    }

    return unit === 'minute' ? String(value).padStart(2, '0') : String(value);
  };

  switch (info.kind) {
    case 'any':
      return t(`every_${unit}`);
    case 'step':
      return t('everyN', { step: info.step, unit: t(`unit_${unit}`) });
    case 'single':
      return t('at', { value: name(info.from ?? 0) });
    case 'range':
      return t('fromTo', { from: name(info.from ?? 0), to: name(info.to ?? 0) });
    case 'list':
      return t('atList', { list: (info.list ?? []).map(name).join(', ') });
  }
}

export function CronExplainer() {
  const { t, i18n } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState(() =>
    shared.input === undefined ? shared.values : { ...shared.values, expression: shared.input.trim() },
  );
  const expression = asString(values.expression);
  const parsed = parseCron(expression);
  const [now] = useState(() => new Date());
  const runs = parsed.ok ? nextRuns(parsed.schedule, now, 5) : [];
  const formatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'full', timeStyle: 'short' });
  const units: Unit[] = ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <Field label={t('expression')} hint={t('hint')}>
            {(props) => (
              <Input
                {...props}
                value={expression}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!parsed.ok && expression.trim() !== '' ? true : undefined}
                onChange={(event) => {
                  setValues({ expression: event.target.value });
                }}
              />
            )}
          </Field>
        </div>
        <ShareLink options={options} values={values} />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('presets')}>
        {presets.map((preset) => (
          <Button
            key={preset}
            size="sm"
            onClick={() => {
              setValues({ expression: preset });
            }}
          >
            <span className="font-mono">{preset}</span>
          </Button>
        ))}
      </div>

      {!parsed.ok && expression.trim() !== '' && <Alert tone="danger">{t(`error_${parsed.error}`)}</Alert>}

      {parsed.ok && (
        <>
          <ToolPane title={t('meaning')}>
            <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,10rem)_1fr]">
              {units.map((unit) => (
                <div key={unit} className="contents">
                  <dt className="text-ink-muted font-mono text-xs">{t(`unit_${unit}`)}</dt>
                  <dd className="text-sm">{describe(parsed.schedule[unit], unit, t, i18n.language)}</dd>
                </div>
              ))}
            </dl>
          </ToolPane>

          <ToolPane title={t('nextRuns')}>
            {runs.length === 0 ? (
              <Text muted>{t('neverRuns')}</Text>
            ) : (
              <ol className="flex flex-col gap-1 font-mono text-sm">
                {runs.map((run) => (
                  <li key={run.getTime()}>{formatter.format(run)}</li>
                ))}
              </ol>
            )}
            <Text muted className="text-xs">
              {t('timezoneNote')}
            </Text>
          </ToolPane>
        </>
      )}
    </div>
  );
}
