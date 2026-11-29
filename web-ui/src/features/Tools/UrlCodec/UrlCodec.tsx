import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useInitialInput } from '_hooks/app/useInitialInput';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { decodeUrl, encodeUrl, parseUrl, type UrlEncodeMode } from '_features/Tools/UrlCodec/url';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Fieldset, SegmentedControl, Select, Field, TextArea } from '_ui';

type Mode = 'encode' | 'decode';

export default function UrlCodec() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const [mode, setMode] = useState<Mode>('encode');
  const [encodeMode, setEncodeMode] = useState<UrlEncodeMode>('component');
  const [plusAsSpace, setPlusAsSpace] = useState(true);
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? '');

  const result = useMemo(() => {
    if (!input) {
      return { output: '', error: false };
    }
    if (mode === 'encode') {
      return { output: encodeUrl(input, encodeMode), error: false };
    }

    const decoded = decodeUrl(input, plusAsSpace);

    return decoded.ok ? { output: decoded.output, error: false } : { output: '', error: true };
  }, [input, mode, encodeMode, plusAsSpace]);

  const parts = useMemo(() => parseUrl(mode === 'decode' ? result.output : input), [mode, input, result.output]);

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
        {mode === 'encode' ? (
          <Field label={t('scope')}>
            {(props) => (
              <Select
                {...props}
                value={encodeMode}
                onValueChange={setEncodeMode}
                options={[
                  { value: 'component', label: t('scopeComponent') },
                  { value: 'uri', label: t('scopeUri') },
                ]}
              />
            )}
          </Field>
        ) : (
          <Checkbox
            label={t('plusAsSpace')}
            checked={plusAsSpace}

            onChange={(e) => {
              setPlusAsSpace(e.target.checked);
            }}
          />
        )}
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
            placeholder={t('placeholder')}
            className="min-h-40"
            onChange={(e) => {
              setInput(e.target.value);
            }}
          />
          {result.error && (
            <p role="alert" className="text-danger font-mono text-xs font-medium">
              {t('invalid')}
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
          <TextArea aria-label={t('output')} value={result.output} readOnly className="min-h-40" />
        </ToolPane>
      </ToolPanes>

      {parts && (
        <section aria-label={t('breakdown')} className="flex flex-col gap-2">
          <span className="text-ink-muted font-mono text-xs font-medium">{t('breakdown')}</span>
          <div className="bg-paper-raised overflow-x-auto rounded-md">
            <table className="w-full border-collapse text-left font-mono text-sm">
              <tbody>
                {(['protocol', 'username', 'host', 'port', 'pathname', 'search', 'hash'] as const)
                  .filter((key) => parts[key])
                  .map((key) => (
                    <tr key={key} className="border-line border-t first:border-t-0">
                      <th scope="row" className="text-ink-muted w-32 px-3 py-2 font-medium">
                        {t(`parts.${key}`)}
                      </th>
                      <td className="px-3 py-2 break-all">{parts[key]}</td>
                    </tr>
                  ))}
                {parts.params.map(([key, value], index) => (
                  <tr key={`${key}-${String(index)}`} className="border-line border-t">
                    <th scope="row" className="text-accent-ink w-32 px-3 py-2 font-medium break-all">
                      ?{key}
                    </th>
                    <td className="px-3 py-2 break-all">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
