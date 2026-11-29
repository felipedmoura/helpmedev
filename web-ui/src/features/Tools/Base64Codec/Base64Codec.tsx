import { useMemo, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { decodeBase64, encodeBase64 } from '_utils/base64';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Fieldset, SegmentedControl, TextArea } from '_ui';

type Mode = 'encode' | 'decode';

export default function Base64Codec() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const [mode, setMode] = useState<Mode>('encode');
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? '');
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
          <SegmentedControl
            label={t('mode')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'encode', label: t('encode') },
              { value: 'decode', label: t('decode') },
            ]}
          />
        </Fieldset>
        {mode === 'encode' && (
          <Checkbox
            label={t('urlSafe')}
            checked={urlSafe}
            onChange={(e) => {
              setUrlSafe(e.target.checked);
            }}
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
            <>
              <HistoryMenu value={input} onRestore={setInput} />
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
            </>
          }
        >
          <TextArea
            aria-label={t('input')}
            aria-invalid={result.error ? true : undefined}
            value={input}
            onFileText={setInput}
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
        <ToolPane
          title={t('output')}
          actions={
            <>
              <SendTo text={result.output} />
              <CopyButton value={result.output} />
            </>
          }
        >
          <TextArea aria-label={t('output')} value={result.output} readOnly />
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
