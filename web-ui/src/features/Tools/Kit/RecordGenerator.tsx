import { useState } from 'react';
import type { TFunction } from 'i18next';
import { RefreshCw } from 'lucide-react';

import { OptionControls } from '_features/Tools/Kit/options';
import { type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useCopyShortcut, useShortcut } from '_hooks/ui/useShortcut';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolToolbar } from '_layout/tool';
import { Button, CopyButton, Field, Heading, Input, Paper } from '_ui';

export interface RecordField {
  label: string;
  value: string;
}

export interface RecordGeneratorProps {
  options?: readonly OptionDef[];
  generate: (values: OptionValues, count: number, t: TFunction) => RecordField[][];
  defaultCount?: number;
  maxCount?: number;
}

const toText = (record: RecordField[]): string => record.map((field) => `${field.label}: ${field.value}`).join('\n');

/** Generates structured records (people, companies, vehicles) and shows each one as a card of labelled fields. */
export function RecordGenerator({ options = [], generate, defaultCount = 3, maxCount = 30 }: RecordGeneratorProps) {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState<OptionValues>(shared.values);
  const [count, setCount] = useState(Math.min(shared.count ?? defaultCount, maxCount));
  const [records, setRecords] = useState(() => generate(shared.values, count, t));

  const run = (nextValues: OptionValues = values, nextCount: number = count) => {
    setRecords(generate(nextValues, Math.min(Math.max(1, Math.floor(nextCount) || 1), maxCount), t));
  };
  const all = records.map(toText).join('\n\n');
  useShortcut({ key: 'Enter' }, () => {
    run();
  });
  useCopyShortcut(all);

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls
          options={options}
          values={values}
          t={t}
          onChange={(next) => {
            setValues(next);
            run(next);
          }}
        />
        <Field label={t('count')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={maxCount}
              value={count}

              onChange={(event) => {
                setCount(Number(event.target.value));
              }}
              onBlur={() => {
                run();
              }}
            />
          )}
        </Field>
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} count={count} />
          <CopyButton value={all} />
          <Button
            variant="primary"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            title="Ctrl+Enter"
            onClick={() => {
              run();
            }}
          >
            <RefreshCw aria-hidden className="size-4" />
            {t('generate')}
          </Button>
        </div>
      </ToolToolbar>

      <ul className="grid gap-4 lg:grid-cols-2">
        {records.map((record, index) => (
          <li key={`${String(index)}-${record[0]?.value ?? ''}`}>
            <Paper className="flex h-full flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <Heading level={3} className="break-words">
                  {record[0]?.value}
                </Heading>
                <CopyButton value={toText(record)} />
              </div>
              <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-3 gap-y-1.5 text-sm">
                {record.slice(1).map((field) => (
                  <div key={field.label} className="contents">
                    <dt className="text-ink-muted font-mono text-xs">{field.label}</dt>
                    <dd className="font-mono break-words">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </Paper>
          </li>
        ))}
      </ul>
    </div>
  );
}
