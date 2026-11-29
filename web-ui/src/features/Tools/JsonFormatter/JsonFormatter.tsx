import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useInitialInput } from '_hooks/app/useInitialInput';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { formatJson, type JsonIndent } from '_features/Tools/JsonFormatter/format';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Field, Select, TextArea } from '_ui';

const SAMPLE = '{"name":"helpmedev","tools":["json","base64","uuid"],"open_source":true,"stars":12345678901234567890}';

export default function JsonFormatter() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? SAMPLE);
  const [indent, setIndent] = useState<JsonIndent>('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [minify, setMinify] = useState(false);

  const result = useMemo(
    () => (input.trim() ? formatJson(input, { indent, sortKeys, minify }) : null),
    [input, indent, sortKeys, minify],
  );

  const error =
    result && !result.ok
      ? result.line
        ? t('invalidAt', { line: result.line, column: result.column })
        : t('invalid')
      : undefined;
  const output = result?.ok ? result.output : '';

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('indent')}>
          {(props) => (
            <Select
              {...props}
              value={indent}
              disabled={minify}
              onValueChange={setIndent}
              options={[
                { value: '2', label: t('indentSpaces', { count: 2 }) },
                { value: '4', label: t('indentSpaces', { count: 4 }) },
                { value: 'tab', label: t('indentTab') },
              ]}
            />
          )}
        </Field>
        <Checkbox
          label={t('minify')}
          checked={minify}
          onChange={(e) => {
            setMinify(e.target.checked);
          }}
        />
        <Checkbox
          label={t('sortKeys')}
          checked={sortKeys}
          onChange={(e) => {
            setSortKeys(e.target.checked);
          }}
        />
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
            aria-invalid={error ? true : undefined}
            value={input}
            onFileText={setInput}
            placeholder={t('placeholder')}
            onChange={(e) => {
              setInput(e.target.value);
            }}
          />
          {error && (
            <p role="alert" className="text-danger font-mono text-xs font-medium">
              {error}
            </p>
          )}
        </ToolPane>
        <ToolPane
          title={t('output')}
          actions={
            <>
              <SendTo text={output} />
              <CopyButton value={output} />
            </>
          }
        >
          <TextArea aria-label={t('output')} value={output} readOnly placeholder={t('empty')} />
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
