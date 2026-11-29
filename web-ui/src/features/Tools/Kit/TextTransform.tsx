import { useState } from 'react';
import type { TFunction } from 'i18next';

import { OptionControls } from '_features/Tools/Kit/options';
import { type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useCopyShortcut } from '_hooks/ui/useShortcut';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, TextArea } from '_ui';

export type TransformResult = string | { error: string };

export interface TextTransformProps {
  options?: readonly OptionDef[];
  transform: (input: string, values: OptionValues, t: TFunction) => TransformResult;
  /** Pre-filled input so the tool shows something useful on first load. */
  sample?: string;
  /** Translation keys overriding the default "Input" / "Output" pane titles. */
  inputLabel?: string;
  outputLabel?: string;
}

/** Input pane → live transformed output pane. */
export function TextTransform({
  options = [],
  transform,
  sample = '',
  inputLabel = 'input',
  outputLabel = 'output',
}: TextTransformProps) {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState<OptionValues>(shared.values);
  const [input, setInput] = useState(shared.input ?? sample);
  const result = transform(input, values, t);
  const output = typeof result === 'string' ? result : '';
  useCopyShortcut(output);
  const inputTitle = t(inputLabel);
  const outputTitle = t(outputLabel);

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} input={input} />
        </div>
      </ToolToolbar>

      <ToolPanes>
        <ToolPane
          title={inputTitle}
          actions={
            <>
              <HistoryMenu value={input} onRestore={setInput} />
              {sample !== '' && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={input === sample}
                  onClick={() => {
                    setInput(sample);
                  }}
                >
                  {t('useExample')}
                </Button>
              )}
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
            aria-label={inputTitle}
            value={input}
            onFileText={setInput}
            className="min-h-64"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane
          title={outputTitle}
          actions={
            <>
              <SendTo text={output} />
              <CopyButton value={output} />
            </>
          }
        >
          <TextArea aria-label={outputTitle} value={output} readOnly className="min-h-64" />
          {typeof result !== 'string' && <Alert tone="danger">{result.error}</Alert>}
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
