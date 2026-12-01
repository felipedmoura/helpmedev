import { useMemo, useState } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { ExplainButton } from '_features/Assistant/ExplainButton';
import { regexFlags, segmentText, type RegexFlag } from '_features/Tools/RegexTester/regex';
import { REGEX_TIMEOUT_MS, useRegexEvaluation } from '_features/Tools/RegexTester/useRegexEvaluation';
import { useToolTranslation } from '_features/Tools/tool-context';
import { packFields, previewOf, unpackFields } from '_state/history';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Checkbox, CopyButton, Field, Fieldset, Input, TextArea } from '_ui';
import { cx } from '_utils/cx';

const SAMPLE_TEXT = 'Contact: ada@example.com, grace@navy.mil\nRelease 2024-02-29 · build 1.12.0';

export default function RegexTester() {
  const { t } = useToolTranslation();
  const [pattern, setPattern] = useState('(?<user>[\\w.]+)@(?<domain>[\\w.]+)');
  const [flags, setFlags] = useState<Set<RegexFlag>>(new Set(['g']));
  const [text, setText] = useState(SAMPLE_TEXT);
  const [replacement, setReplacement] = useState('');

  const flagString = regexFlags.filter((flag) => flags.has(flag)).join('');
  const result = useRegexEvaluation(
    pattern ? { pattern, flags: flagString, text, replacement: replacement === '' ? null : replacement } : null,
  );
  const segments = useMemo(() => (result?.ok ? segmentText(text, result.matches) : null), [result, text]);

  const restore = (entry: string) => {
    const fields = unpackFields(entry, 4);

    if (fields) {
      const [savedPattern = '', savedFlags = '', savedText = '', savedReplacement = ''] = fields;

      setPattern(savedPattern);
      setFlags(new Set(regexFlags.filter((flag) => savedFlags.includes(flag))));
      setText(savedText);
      setReplacement(savedReplacement);
    }
  };

  const toggleFlag = (flag: RegexFlag, enabled: boolean) => {
    const next = new Set(flags);

    if (enabled) {
      next.add(flag);
    } else {
      next.delete(flag);
    }
    setFlags(next);
  };

  const error =
    result && !result.ok
      ? result.error === 'timeout'
        ? t('timeout', { ms: REGEX_TIMEOUT_MS })
        : `${t('invalid')} ${result.message}`
      : undefined;

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar className="items-start">
        <div className="min-w-64 flex-1">
          <Field label={t('pattern')} error={error}>
            {(props) => (
              <div className="flex items-center gap-1 font-mono">
                <span aria-hidden className="text-ink-muted">
                  /
                </span>
                <Input
                  {...props}
                  value={pattern}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => {
                    setPattern(e.target.value);
                  }}
                />
                <span aria-hidden className="text-ink-muted">
                  /{flagString}
                </span>
              </div>
            )}
          </Field>
        </div>
        <Fieldset legend={t('flags')}>
          <div className="flex h-10 flex-wrap items-center gap-x-3">
            {regexFlags.map((flag) => (
              <Checkbox
                key={flag}
                label={flag}
                title={t(`flag.${flag}`)}
                aria-label={`${flag} · ${t(`flag.${flag}`)}`}
                checked={flags.has(flag)}
                onChange={(e) => {
                  toggleFlag(flag, e.target.checked);
                }}
              />
            ))}
          </div>
        </Fieldset>
      </ToolToolbar>

      <ToolPane
        title={t('text')}
        actions={
          <>
            <HistoryMenu
              value={packFields([pattern, flagString, text, replacement])}
              onRestore={restore}
              preview={(entry) => {
                const fields = unpackFields(entry, 4);

                return fields
                  ? previewOf(`/${fields[0] ?? ''}/${fields[1] ?? ''} ${fields[2] ?? ''}`)
                  : previewOf(entry);
              }}
            />
            <ExplainButton kind="regex" text={`/${pattern}/${[...flags].join('')}\n\n${text}`} />
          </>
        }
      >
        <TextArea
          aria-label={t('text')}
          value={text}
          onFileText={setText}
          className="min-h-32"
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </ToolPane>

      {segments && result?.ok && (
        <ToolPane
          title={t('matches', { count: result.matches.length }) + (result.truncated ? ` · ${t('truncated')}` : '')}
        >
          <pre
            aria-label={t('highlighted')}
            className="bg-paper-sunken max-h-72 overflow-auto rounded-md p-3 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap"
          >
            {segments.map((segment, index) =>
              segment.match === null ? (
                segment.text
              ) : (
                <mark
                  key={index}
                  className={cx(
                    'bg-accent text-on-accent animate-fade-in rounded-[2px] px-px',
                    // Adjacent matches are told apart by an underline, not a lighter (low-contrast) fill.
                    segment.match % 2 === 1 && 'decoration-on-accent underline decoration-2 underline-offset-2',
                  )}
                >
                  {segment.text}
                </mark>
              ),
            )}
          </pre>

          {result.matches.length > 0 && (
            <ol className="bg-paper-raised max-h-72 overflow-auto rounded-md font-mono text-sm">
              {result.matches.slice(0, 100).map((match, index) => (
                <li
                  key={`${String(match.index)}-${String(index)}`}
                  className="animate-fade-in border-line flex flex-col gap-1 border-t px-3 py-2 first:border-t-0"
                >
                  <span>
                    <span className="text-ink-muted">
                      #{index + 1} @{match.index}
                    </span>{' '}
                    <span className="font-semibold break-all">{match.value === '' ? '∅' : match.value}</span>
                  </span>
                  {match.groups.length > 0 && (
                    <span className="text-ink-muted flex flex-wrap gap-x-3 text-xs">
                      {match.groups.map((group, groupIndex) => (
                        <span key={groupIndex}>
                          {group.name ?? `$${String(groupIndex + 1)}`}:{' '}
                          <span className="text-ink">{group.value ?? '—'}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </ToolPane>
      )}

      <ToolPane
        title={t('replace')}
        actions={result?.ok && result.replaced !== null ? <CopyButton value={result.replaced} /> : undefined}
      >
        <Input
          aria-label={t('replacement')}
          value={replacement}
          placeholder={t('replacementPlaceholder')}
          spellCheck={false}
          onChange={(e) => {
            setReplacement(e.target.value);
          }}
        />
        {result?.ok && result.replaced !== null && (
          <TextArea aria-label={t('replaced')} value={result.replaced} readOnly className="min-h-24" />
        )}
      </ToolPane>
    </div>
  );
}
