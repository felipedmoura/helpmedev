import { useMemo, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { decodeBase64, encodeBase64 } from '_features/Tools/Base64Codec/base64';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Fieldset, TextArea } from '_ui';
import { cx } from '_utils/cx';

type Mode = 'encode' | 'decode';

export default function Base64Codec() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const [mode, setMode] = useState<Mode>('encode');
  const [input, setInput] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);

  const result = useMemo(() => {
    if (!input) {
      return { output: '', error: undefined };
    }
    if (mode === 'encode') {
      return { output: encodeBase64(input, urlSafe), error: undefined };
    }

    const decoded = decodeBase64(input);

    return decoded.ok
      ? { output: decoded.output, error: undefined }
      : { output: '', error: decoded.reason === 'utf8' ? t('invalidUtf8') : t('invalid') };
  }, [input, mode, urlSafe, t]);

  const swap = () => {
    setMode(mode === 'encode' ? 'decode' : 'encode');
    setInput(result.output);
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Fieldset legend={t('mode')}>
          <div role="radiogroup" className="border-line-strong inline-flex rounded-sm border-[1.5px] p-0.5">
            {(['encode', 'decode'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => {
                  setMode(value);
                }}
                className={cx(
                  'h-8 cursor-pointer rounded-[1px] px-3 font-mono text-sm font-medium transition-colors',
                  mode === value ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink',
                )}
              >
                {t(value)}
              </button>
            ))}
          </div>
        </Fieldset>
        {mode === 'encode' && (
          <Checkbox
            label={t('urlSafe')}
            checked={urlSafe}
            onChange={(e) => {
              setUrlSafe(e.target.checked);
            }}
            className="h-10"
          />
        )}
        <Button onClick={swap} disabled={!result.output} className="ml-auto">
          <ArrowDownUp aria-hidden className="size-4" />
          {t('swap')}
        </Button>
      </ToolToolbar>

      <ToolPanes>
        <ToolPane
          title={t('input')}
          actions={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput('');
              }}
              disabled={!input}
            >
              {tc('actions.clear')}
            </Button>
          }
        >
          <TextArea
            aria-label={t('input')}
            aria-invalid={result.error ? true : undefined}
            value={input}
            placeholder={mode === 'encode' ? t('placeholderEncode') : t('placeholderDecode')}
            onChange={(e) => {
              setInput(e.target.value);
            }}
          />
          {result.error && (
            <p role="alert" className="text-danger font-mono text-xs font-medium">
              {result.error}
            </p>
          )}
        </ToolPane>
        <ToolPane title={t('output')} actions={<CopyButton value={result.output} />}>
          <TextArea aria-label={t('output')} value={result.output} readOnly />
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
