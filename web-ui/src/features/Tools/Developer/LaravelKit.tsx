import { useMemo, useState } from 'react';

import { downloadText } from '_features/Tools/Kit/download';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, Field, Fieldset, Input, SegmentedControl, TextArea } from '_ui';

import { parseCreateTable } from './laravel/ddl';
import { tableFromJson } from './laravel/fromJson';
import { generateAll, laravelFiles, type LaravelFile } from './laravel/generate';
import { DDL_SAMPLE, JSON_SAMPLE } from './laravel/samples';
import { modelName, snake, tableName } from './laravel/table';

type Source = 'sql' | 'json';

const describe = (column: {
  type: string;
  length?: number;
  precision?: number;
  scale?: number;
  enumValues?: string[];
}) =>
  column.type === 'decimal'
    ? `decimal(${column.precision ?? 10}, ${column.scale ?? 2})`
    : column.type === 'enum'
      ? `enum(${(column.enumValues ?? []).join(', ')})`
      : column.length && column.type !== 'string'
        ? `${column.type}(${column.length})`
        : column.length && column.length !== 255
          ? `string(${column.length})`
          : column.type;

export function LaravelKit() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [source, setSource] = useState<Source>(initial && /^\s*[[{]/.test(initial) ? 'json' : 'sql');
  const [input, setInput] = useState(initial ?? DDL_SAMPLE);
  const [table, setTable] = useState('posts');
  const [model, setModel] = useState('');
  const [file, setFile] = useState<LaravelFile>('migration');

  const parsed = useMemo(() => {
    if (source === 'sql') {
      return parseCreateTable(input);
    }

    const result = tableFromJson(input, snake(table) || 'items');

    return result.ok ? { ...result, skipped: [] } : result;
  }, [source, input, table]);
  const files = useMemo(() => (parsed.ok ? generateAll(parsed.table, model) : []), [parsed, model]);
  const current = files.find((item) => item.kind === file);

  const switchSource = (next: Source) => {
    setSource(next);
    if (!input.trim() || input === DDL_SAMPLE || input === JSON_SAMPLE) {
      setInput(next === 'sql' ? DDL_SAMPLE : JSON_SAMPLE);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Fieldset legend={t('source')}>
          <SegmentedControl
            label={t('source')}
            value={source}
            onChange={switchSource}
            options={[
              { value: 'sql', label: t('source_sql') },
              { value: 'json', label: t('source_json') },
            ]}
          />
        </Fieldset>
        {source === 'json' && (
          <Field label={t('table')}>
            {(props) => (
              <Input
                {...props}
                value={table}
                className="w-44 font-mono"
                onChange={(event) => {
                  setTable(event.target.value);
                }}
              />
            )}
          </Field>
        )}
        <Field label={t('model')}>
          {(props) => (
            <Input
              {...props}
              value={model}
              placeholder={parsed.ok ? modelName(parsed.table.name) : ''}
              className="w-44 font-mono"
              onChange={(event) => {
                setModel(event.target.value);
              }}
            />
          )}
        </Field>
      </ToolToolbar>

      <ToolPane
        title={t(`input_${source}`)}
        actions={
          <>
            <HistoryMenu value={input} onRestore={setInput} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput(source === 'sql' ? DDL_SAMPLE : JSON_SAMPLE);
              }}
            >
              {t('sample')}
            </Button>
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
          aria-label={t(`input_${source}`)}
          value={input}
          onFileText={setInput}
          spellCheck={false}
          className="min-h-56 font-mono text-xs"
          onChange={(event) => {
            setInput(event.target.value);
          }}
        />
      </ToolPane>

      {!parsed.ok ? (
        input.trim() && <Alert tone="danger">{t(`error_${parsed.error}`)}</Alert>
      ) : (
        <>
          <section aria-label={t('columns')} className="flex flex-col gap-2">
            <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">
              {t('columnsOf', { table: parsed.table.name, count: parsed.table.columns.length })}
            </h2>
            <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={t('columns')}>
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-ink-muted text-xs">
                  <tr>
                    {[t('column'), t('type'), t('nullable'), t('default'), t('keys')].map((label) => (
                      <th key={label} scope="col" className="py-1 pr-4 font-medium">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.table.columns.map((column) => (
                    <tr key={column.name} className="border-t border-current/10 font-mono text-xs">
                      <td className="py-1.5 pr-4">{column.name}</td>
                      <td className="py-1.5 pr-4">
                        {column.unsigned && column.type !== 'id' ? 'unsigned ' : ''}
                        {describe(column)}
                      </td>
                      <td className="py-1.5 pr-4">{column.nullable ? t('yes') : '—'}</td>
                      <td className="py-1.5 pr-4">{column.default ?? '—'}</td>
                      <td className="py-1.5 pr-4">
                        {[
                          column.primary && 'PK',
                          column.unique && 'UNIQUE',
                          column.foreign && `→ ${column.foreign.table}.${column.foreign.column}`,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.skipped.length > 0 && (
              <p className="text-ink-muted text-xs">{t('skipped', { items: parsed.skipped.join(' · ') })}</p>
            )}
            {source === 'json' && tableName(modelName(parsed.table.name)) !== parsed.table.name && (
              <p className="text-ink-muted text-xs">{t('tableHint')}</p>
            )}
          </section>

          {current && (
            <ToolPane
              title={t('files')}
              actions={
                <>
                  <CopyButton value={current.code} />
                  <Button
                    size="sm"
                    onClick={() => {
                      downloadText(current.path.split('/').at(-1) ?? 'file.php', current.code, 'application/x-php');
                    }}
                  >
                    {t('download')}
                  </Button>
                </>
              }
            >
              <div className="flex flex-col gap-2">
                <SegmentedControl
                  label={t('files')}
                  value={file}
                  onChange={setFile}
                  options={laravelFiles.map((kind) => ({ value: kind, label: t(`file_${kind}`) }))}
                />
                <p className="text-ink-muted font-mono text-xs">{current.path}</p>
                <TextArea
                  aria-label={current.path}
                  value={current.code}
                  readOnly
                  spellCheck={false}
                  className="min-h-80 font-mono text-xs"
                />
              </div>
            </ToolPane>
          )}
        </>
      )}
    </div>
  );
}
