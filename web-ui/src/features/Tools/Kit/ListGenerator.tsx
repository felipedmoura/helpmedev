import { useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

import { OptionControls } from '_features/Tools/Kit/options';
import { type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useCopyShortcut, useShortcut } from '_hooks/ui/useShortcut';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, Field, Input, TextArea } from '_ui';

export interface ListGeneratorProps {
  options?: readonly OptionDef[];
  /** Produces `count` results (one per line) for the current option values. */
  generate: (values: OptionValues, count: number) => string[] | { error: string };
  defaultCount?: number;
  maxCount?: number;
  /** Hide the quantity field for tools that always produce one record. */
  singleResult?: boolean;
  /** Translation key for the results title; defaults to "N results". */
  titleKey?: string;
  /** Extra content under the results (e.g. a strength meter) computed from the current options. */
  footer?: (values: OptionValues) => ReactNode;
}

/** Options bar + "Generate" button + a read-only list of results. Regenerates whenever an option changes. */
export function ListGenerator({
  options = [],
  generate,
  defaultCount = 5,
  maxCount = 100,
  singleResult = false,
  titleKey,
  footer,
}: ListGeneratorProps) {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState<OptionValues>(shared.values);
  const [count, setCount] = useState(singleResult ? 1 : Math.min(shared.count ?? defaultCount, maxCount));
  const [result, setResult] = useState(() => generate(shared.values, singleResult ? 1 : count));

  const run = (nextValues: OptionValues = values, nextCount: number = count) => {
    setResult(generate(nextValues, Math.min(Math.max(1, Math.floor(nextCount) || 1), maxCount)));
  };
  const lines = Array.isArray(result) ? result : [];
  const output = lines.join('\n');
  useShortcut({ key: 'Enter' }, () => {
    run();
  });
  useCopyShortcut(output);
  const title = titleKey ? t(titleKey) : t('results', { count: lines.length });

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
        {!singleResult && (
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
        )}
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} count={singleResult ? undefined : count} />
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

      <ToolPane title={title} actions={<CopyButton value={output} />}>
        <TextArea aria-label={title} value={output} readOnly className="min-h-72" />
        {!Array.isArray(result) && <Alert tone="danger">{result.error}</Alert>}
      </ToolPane>
      {footer?.(values)}
    </div>
  );
}
