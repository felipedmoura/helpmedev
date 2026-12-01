import { useState } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { asBoolean, type OptionDef } from '_features/Tools/Kit/option-values';
import { OptionControls } from '_features/Tools/Kit/options';
import { useToolTranslation } from '_features/Tools/tool-context';
import { packFields, previewOf, unpackFields } from '_state/history';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Text, TextArea } from '_ui';
import { cx } from '_utils/cx';

import { diffLines, toUnifiedDiff } from './diff';

const options: readonly OptionDef[] = [
  { kind: 'checkbox', key: 'ignoreWhitespace', label: 'ignoreWhitespace', default: false },
  { kind: 'checkbox', key: 'ignoreCase', label: 'ignoreCase', default: false },
  { kind: 'checkbox', key: 'sortJson', label: 'sortJson', default: false },
];

const ORIGINAL = 'name: helpmedev\nversion: 1\nfeatures:\n  - json\n  - base64\n';
const CHANGED = 'name: helpmedev\nversion: 2\nfeatures:\n  - json\n  - yaml\n  - base64\n';

/** Sorts object keys recursively so two JSON documents compare by content, not by key order. */
function normalizeJson(text: string): string {
  const sort = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(sort)
      : value !== null && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, nested]) => [key, sort(nested)]),
          )
        : value;

  try {
    return JSON.stringify(sort(JSON.parse(text)), null, 2);
  } catch {
    return text;
  }
}

export function TextDiff() {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState(shared.values);
  const [original, setOriginal] = useState(ORIGINAL);
  const [changed, setChanged] = useState(CHANGED);
  const sortJson = asBoolean(values.sortJson);
  const result = diffLines(sortJson ? normalizeJson(original) : original, sortJson ? normalizeJson(changed) : changed, {
    ignoreWhitespace: asBoolean(values.ignoreWhitespace),
    ignoreCase: asBoolean(values.ignoreCase),
  });
  const restore = (entry: string) => {
    const fields = unpackFields(entry, 2);

    if (fields) {
      setOriginal(fields[0] ?? '');
      setChanged(fields[1] ?? '');
    }
  };
  const patch = result.ok ? toUnifiedDiff(result.lines) : '';

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} />
        </div>
      </ToolToolbar>

      <ToolPanes>
        <ToolPane
          title={t('original')}
          actions={
            <>
              <HistoryMenu
                value={packFields([original, changed])}
                onRestore={restore}
                preview={(entry) => {
                  const fields = unpackFields(entry, 2);

                  return fields ? previewOf(`${fields[0] ?? ''} ⇄ ${fields[1] ?? ''}`) : previewOf(entry);
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setOriginal('');
                }}
              >
                {t('clear')}
              </Button>
            </>
          }
        >
          <TextArea
            aria-label={t('original')}
            value={original}
            onFileText={setOriginal}
            className="min-h-56"
            onChange={(event) => {
              setOriginal(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane
          title={t('changed')}
          actions={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setChanged('');
              }}
            >
              {t('clear')}
            </Button>
          }
        >
          <TextArea
            aria-label={t('changed')}
            value={changed}
            onFileText={setChanged}
            className="min-h-56"
            onChange={(event) => {
              setChanged(event.target.value);
            }}
          />
        </ToolPane>
      </ToolPanes>

      <ToolPane
        title={t('differences')}
        actions={
          result.ok && (
            <>
              <Badge tone="ok">+{result.added}</Badge>
              <Badge tone="danger">−{result.removed}</Badge>
              <CopyButton value={patch} />
            </>
          )
        }
      >
        {!result.ok && <Alert tone="danger">{t('tooLarge')}</Alert>}
        {result.ok && result.added + result.removed === 0 && <Text muted>{t('identical')}</Text>}
        {result.ok && result.added + result.removed > 0 && (
          <section
            aria-label={t('differences')}
            className="bg-paper-sunken max-h-[32rem] overflow-auto rounded-sm py-1 font-mono text-sm"
          >
            {result.lines.map((line, index) => (
              <div
                key={`${String(index)}-${line.text}`}
                className={cx(
                  'flex gap-3 px-3 whitespace-pre-wrap',
                  line.type === 'add' && 'bg-ok-soft',
                  line.type === 'remove' && 'bg-danger-soft',
                )}
              >
                <span aria-hidden className="text-ink-subtle w-8 shrink-0 text-right select-none">
                  {line.left ?? ''}
                </span>
                <span aria-hidden className="text-ink-subtle w-8 shrink-0 text-right select-none">
                  {line.right ?? ''}
                </span>
                <span aria-hidden className="w-3 shrink-0 select-none">
                  {line.type === 'add' ? '+' : line.type === 'remove' ? '−' : ''}
                </span>
                <span className="min-w-0 break-words">{line.text || ' '}</span>
              </div>
            ))}
          </section>
        )}
      </ToolPane>
    </div>
  );
}
