import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToolTranslation } from '_features/Tools/tool-context';
import { formatJson, type JsonIndent } from '_features/Tools/JsonFormatter/format';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Field, Select, TextArea } from '_ui';

const SAMPLE = '{"name":"helpmedev","tools":["json","base64","uuid"],"open_source":true,"stars":12345678901234567890}';

export default function JsonFormatter() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const [input, setInput] = useState(SAMPLE);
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
              onChange={(e) => {
                setIndent(e.target.value as JsonIndent);
              }}
            >
              <option value="2">{t('indentSpaces', { count: 2 })}</option>
              <option value="4">{t('indentSpaces', { count: 4 })}</option>
              <option value="tab">{t('indentTab')}</option>
            </Select>
          )}
        </Field>
        <Checkbox
          label={t('minify')}
          checked={minify}
          onChange={(e) => {
            setMinify(e.target.checked);
          }}
          className="h-10"
        />
        <Checkbox
          label={t('sortKeys')}
          checked={sortKeys}
          onChange={(e) => {
            setSortKeys(e.target.checked);
          }}
          className="h-10"
        />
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
            aria-invalid={error ? true : undefined}
            value={input}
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
        <ToolPane title={t('output')} actions={<CopyButton value={output} />}>
          <TextArea aria-label={t('output')} value={output} readOnly placeholder={t('empty')} />
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
