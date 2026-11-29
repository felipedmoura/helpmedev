import { useMemo, useState } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { OptionControls } from '_features/Tools/Kit/options';
import { asBoolean, asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, TextArea } from '_ui';

import { generateSchema, validateJson } from './schema';

const options: readonly OptionDef[] = [
  {
    kind: 'select',
    key: 'mode',
    label: 'mode',
    default: 'generate',
    choices: [
      { value: 'generate', label: 'generate' },
      { value: 'validate', label: 'validate' },
    ],
  },
  { kind: 'checkbox', key: 'required', label: 'requiredFields', default: true },
  { kind: 'checkbox', key: 'formats', label: 'formats', default: true },
];

const SAMPLE = `{
  "id": 42,
  "email": "ana@example.com",
  "createdAt": "2026-11-29T10:00:00Z",
  "items": [
    { "sku": "A-1", "price": 9.9, "note": null },
    { "sku": "B-2", "price": 12, "note": "gift" }
  ]
}`;

const pretty = (value: unknown) => JSON.stringify(value, null, 2);

export function JsonSchema() {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const initial = useInitialInput();
  const [values, setValues] = useState(shared.values);
  const [input, setInput] = useState(shared.input ?? initial ?? SAMPLE);
  const settings = { required: asBoolean(values.required), formats: asBoolean(values.formats) };
  const generated = useMemo(
    () => generateSchema(input, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settings is derived from values
    [input, values],
  );
  const [schema, setSchema] = useState(() => (generated.ok ? pretty(generated.schema) : ''));
  const validating = asString(values.mode) === 'validate';
  const validation = useMemo(() => (validating ? validateJson(schema, input) : undefined), [validating, schema, input]);
  const schemaText = generated.ok ? pretty(generated.schema) : '';
  const visibleOptions = validating ? options.slice(0, 1) : options;

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={visibleOptions} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} />
        </div>
      </ToolToolbar>

      <ToolPanes>
        <ToolPane
          title={validating ? t('data') : t('example')}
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
            aria-label={validating ? t('data') : t('example')}
            value={input}
            onFileText={setInput}
            spellCheck={false}
            className="min-h-80 font-mono"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
        </ToolPane>

        {validating ? (
          <ToolPane title={t('schema')}>
            <TextArea
              aria-label={t('schema')}
              value={schema}
              onFileText={setSchema}
              spellCheck={false}
              className="min-h-80 font-mono"
              onChange={(event) => {
                setSchema(event.target.value);
              }}
            />
          </ToolPane>
        ) : (
          <ToolPane
            title={t('schema')}
            actions={
              generated.ok && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSchema(schemaText);
                      setValues({ ...values, mode: 'validate' });
                    }}
                  >
                    {t('useToValidate')}
                  </Button>
                  <SendTo text={schemaText} />
                  <CopyButton value={schemaText} />
                </>
              )
            }
          >
            {generated.ok ? (
              <TextArea aria-label={t('schema')} value={schemaText} readOnly className="min-h-80 font-mono" />
            ) : (
              <Alert tone="danger">{t('invalidJson', { message: generated.error })}</Alert>
            )}
          </ToolPane>
        )}
      </ToolPanes>

      {validation && (
        <section aria-label={t('result')} aria-live="polite" className="flex flex-col gap-3">
          {!validation.ok ? (
            <Alert tone="danger">
              {t(validation.which === 'schema' ? 'invalidSchema' : 'invalidData', { message: validation.message })}
            </Alert>
          ) : validation.valid ? (
            <div>
              <Badge tone="ok">{t('valid')}</Badge>
            </div>
          ) : (
            <>
              <div>
                <Badge tone="danger">{t('errors', { count: validation.errors.length })}</Badge>
              </div>
              <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={t('result')}>
                <table className="w-full text-left text-sm">
                  <thead className="text-ink-muted text-xs">
                    <tr>
                      <th scope="col" className="py-1 pr-4 font-medium">
                        {t('path')}
                      </th>
                      <th scope="col" className="py-1 pr-4 font-medium">
                        {t('keyword')}
                      </th>
                      <th scope="col" className="py-1 font-medium">
                        {t('message')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.errors.map((error) => (
                      <tr key={`${error.path}|${error.message}`} className="border-t border-current/10">
                        <td className="py-1.5 pr-4 font-mono text-xs break-all">{error.path}</td>
                        <td className="py-1.5 pr-4 font-mono text-xs">{error.keyword}</td>
                        <td className="py-1.5">{error.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
