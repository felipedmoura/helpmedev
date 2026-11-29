import { useState } from 'react';
import type { TFunction } from 'i18next';

import { OptionControls } from '_features/Tools/Kit/options';
import { type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, CopyButton, Output, Text } from '_ui';

export interface ResultRow {
  label: string;
  value: string;
}

/** `null` while the inputs are incomplete; `{ error }` when they are invalid. */
export type CalculatorResult = { rows: ResultRow[]; notes?: string[] } | { error: string } | null;

export interface CalculatorProps {
  fields: readonly OptionDef[];
  compute: (values: OptionValues, t: TFunction) => CalculatorResult;
  /** Shown above the results, e.g. the formula used. */
  caption?: (t: TFunction) => string;
}

/** Input fields → live list of labelled results. */
export function Calculator({ fields, compute, caption }: CalculatorProps) {
  const { t } = useToolTranslation();
  const shared = useSharedState(fields);
  const [values, setValues] = useState<OptionValues>(() => {
    // Text handed over by smart paste or "Send to" fills the first free-text field.
    const target = fields.find((field) => field.kind === 'text' || field.kind === 'decimal')?.key;

    return shared.input !== undefined && target ? { ...shared.values, [target]: shared.input.trim() } : shared.values;
  });
  const result = compute(values, t);

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={fields} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={fields} values={values} />
        </div>
      </ToolToolbar>

      {caption && (
        <Text muted className="font-mono text-sm">
          {caption(t)}
        </Text>
      )}

      <ToolPane title={t('result')}>
        <section aria-label={t('result')} aria-live="polite" className="flex flex-col gap-2">
          {result === null && <Text muted>{t('fillValues')}</Text>}
          {result && 'error' in result && <Alert tone="danger">{result.error}</Alert>}
          {result && 'rows' in result && (
            <>
              <dl className="grid gap-2 sm:grid-cols-[minmax(0,14rem)_1fr]">
                {result.rows.map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-ink-muted self-center font-mono text-xs">{row.label}</dt>
                    <dd className="flex items-center gap-2">
                      <Output aria-label={row.label} className="flex-1">
                        {row.value}
                      </Output>
                      <CopyButton value={row.value} />
                    </dd>
                  </div>
                ))}
              </dl>
              {result.notes?.map((note) => (
                <Text key={note} muted className="text-xs">
                  {note}
                </Text>
              ))}
            </>
          )}
        </section>
      </ToolPane>
    </div>
  );
}
