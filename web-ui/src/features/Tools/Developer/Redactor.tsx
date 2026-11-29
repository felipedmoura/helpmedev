import { useMemo, useState } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { OptionControls } from '_features/Tools/Kit/options';
import { asBoolean, type OptionDef } from '_features/Tools/Kit/option-values';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, TextArea } from '_ui';

import { redact, redactGroups, type RedactGroup, type RedactKind } from './redact';

const options: readonly OptionDef[] = redactGroups.map((group) => ({
  kind: 'checkbox' as const,
  key: group,
  label: `group_${group}`,
  default: true,
}));

// Built from parts so secret scanners do not mistake this fake key for a real one.
const FAKE_STRIPE_KEY = ['sk', 'live', '4eC39HqLyjWDarjtT1zdp7dc'].join('_');

const SAMPLE = `[2026-11-29 10:42:01] production.ERROR: Payment failed for ana.souza@example.com (CPF 529.982.247-25)
  card=4111 1111 1111 1111 ip=200.147.67.142
  request: POST https://api.example.com/v1/charges
  headers: { "Authorization": "Bearer ${FAKE_STRIPE_KEY}" }
  DATABASE_URL=postgres://app:Sup3rS3cret@db.internal:5432/app
  AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE`;

export function Redactor() {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const initial = useInitialInput();
  const [values, setValues] = useState(shared.values);
  const [input, setInput] = useState(shared.input ?? initial ?? SAMPLE);
  const groups = useMemo(() => new Set(redactGroups.filter((group) => asBoolean(values[group]))), [values]);
  const result = useMemo(() => redact(input, groups as ReadonlySet<RedactGroup>), [input, groups]);
  const counts = result.findings.reduce<Partial<Record<RedactKind, number>>>(
    (all, item) => ({ ...all, [item.kind]: (all[item.kind] ?? 0) + 1 }),
    {},
  );

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} />
        </div>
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
            className="min-h-72"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane
          title={t('redacted')}
          actions={
            <>
              <SendTo text={result.text} />
              <CopyButton value={result.text} />
            </>
          }
        >
          <TextArea aria-label={t('redacted')} value={result.text} readOnly className="min-h-72" />
        </ToolPane>
      </ToolPanes>

      <section aria-label={t('findings')} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {result.findings.length === 0 ? (
            <Badge tone="ok">{t('nothingFound')}</Badge>
          ) : (
            (Object.keys(counts) as RedactKind[]).map((kind) => (
              <Badge
                key={kind}
                tone={
                  kind.endsWith('KEY') ||
                  kind.includes('TOKEN') ||
                  kind.includes('PASSWORD') ||
                  kind === 'JWT' ||
                  kind === 'BEARER' ||
                  kind === 'AWS_SECRET'
                    ? 'danger'
                    : 'warn'
                }
              >
                {t(`kind_${kind}`)}: {counts[kind]}
              </Badge>
            ))
          )}
        </div>

        {result.mapping.length > 0 && (
          <details className="bg-paper-raised rounded-md px-4 py-3 text-sm">
            <summary className="text-ink-muted hover:text-ink cursor-pointer font-mono text-xs">
              {t('mapping', { count: result.mapping.length })}
            </summary>
            <p className="text-ink-muted mt-2 text-xs">{t('mappingHint')}</p>
            <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,12rem)_1fr]">
              {result.mapping.map(([placeholder, value]) => (
                <div key={placeholder} className="contents">
                  <dt className="font-mono text-xs font-semibold">{placeholder}</dt>
                  <dd className="font-mono text-xs break-all">{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </section>
    </div>
  );
}
