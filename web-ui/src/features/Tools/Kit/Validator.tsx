import { useState } from 'react';
import type { TFunction } from 'i18next';
import { Wand2 } from 'lucide-react';

import { OptionControls } from '_features/Tools/Kit/options';
import { type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Badge, Button, Text, TextArea } from '_ui';

export interface Verdict {
  valid: boolean;
  /** Already translated, shown next to the verdict (detected brand, UF…). */
  detail?: string;
}

export interface ValidatorProps {
  options?: readonly OptionDef[];
  validate: (value: string, values: OptionValues, t: TFunction) => Verdict;
  /** Produces a valid sample so people can see the expected format. */
  sample?: (values: OptionValues) => string;
  placeholder?: string;
}

const MAX_LINES = 500;

/** Validates one value per line and lists a verdict for each. */
export function Validator({ options = [], validate, sample, placeholder }: ValidatorProps) {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState<OptionValues>(shared.values);
  const [input, setInput] = useState(() => shared.input ?? sample?.(shared.values) ?? '');
  const lines = input
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_LINES);
  const verdicts = lines.map((line) => ({ line, verdict: validate(line, values, t) }));
  const validCount = verdicts.filter(({ verdict }) => verdict.valid).length;

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} input={input} />
          {sample && (
            <Button
              onClick={() => {
                setInput(sample(values));
              }}
            >
              <Wand2 aria-hidden className="size-4" />
              {t('useExample')}
            </Button>
          )}
        </div>
      </ToolToolbar>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPane
          title={t('input')}
          actions={
            <>
              <HistoryMenu value={input} onRestore={setInput} />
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
            aria-label={t('input')}
            value={input}
            onFileText={setInput}
            placeholder={placeholder}
            className="min-h-48"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
          <Text muted className="text-xs">
            {t('oneValuePerLine')}
          </Text>
        </ToolPane>

        <ToolPane title={t('result')}>
          <section aria-label={t('result')} aria-live="polite" className="flex flex-col gap-2">
            {verdicts.length === 0 ? (
              <Text muted>{t('typeToValidate')}</Text>
            ) : (
              <>
                {verdicts.length > 1 && (
                  <Text muted className="text-xs">
                    {t('validationSummary', { valid: validCount, invalid: verdicts.length - validCount })}
                  </Text>
                )}
                <ul className="flex flex-col gap-1.5">
                  {verdicts.map(({ line, verdict }, index) => (
                    <li
                      key={`${String(index)}-${line}`}
                      className="bg-paper-sunken flex flex-wrap items-center gap-2 rounded-sm px-2.5 py-2"
                    >
                      <Badge tone={verdict.valid ? 'ok' : 'danger'}>{verdict.valid ? t('valid') : t('invalid')}</Badge>
                      <span className="font-mono text-sm break-all">{line}</span>
                      {verdict.detail && <span className="text-ink-muted text-xs">{verdict.detail}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </ToolPane>
      </div>
    </div>
  );
}
