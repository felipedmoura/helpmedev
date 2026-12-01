import { Fragment, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Code, CopyButton, Eyebrow, SegmentedControl } from '_ui';

/** Text with `inline code` between backticks; nothing else is interpreted, so translations stay plain strings. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, index) => (
        // Odd parts sit between a pair of backticks.
        <Fragment key={index}>{index % 2 === 1 ? <Code>{part}</Code> : part}</Fragment>
      ))}
    </>
  );
}

export function CodeBlock({ value, label }: { value: string; label?: string }) {
  return (
    <div className="group relative">
      {label && <Eyebrow className="mb-1.5 block">{label}</Eyebrow>}
      {/* Focusable so keyboard users can scroll long lines. */}
      <pre
        tabIndex={0}
        className="bg-paper-sunken focus-visible:ring-accent/40 scroll-clean max-h-96 overflow-auto rounded-sm p-3 pr-20 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap focus-visible:ring-4 focus-visible:outline-none"
      >
        <code>{value}</code>
      </pre>
      <CopyButton value={value} variant="ghost" className="absolute top-1.5 right-1.5" />
    </div>
  );
}

export interface CodeTab<Id extends string> {
  id: Id;
  label: string;
  code: string;
}

/** One code block with a language switch above it. */
export function CodeTabs<Id extends string>({ tabs }: { tabs: readonly CodeTab<Id>[] }) {
  const { t } = useTranslation('integration');
  const [selected, setSelected] = useState<Id | undefined>(undefined);
  const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];

  if (!active) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <SegmentedControl
          label={t('language')}
          value={active.id}
          options={tabs.map((tab) => ({ value: tab.id, label: tab.label }))}
          onChange={setSelected}
        />
      </div>
      <CodeBlock value={active.code} />
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <Eyebrow>{title}</Eyebrow>
      {children}
    </section>
  );
}

export interface FieldRow {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export function FieldTable({ rows }: { rows: readonly FieldRow[] }) {
  const { t } = useTranslation('integration');

  return (
    <div className="scroll-clean overflow-x-auto">
      <table className="w-full min-w-120 border-collapse text-left text-[13px]">
        <thead>
          <tr className="text-ink-subtle border-line border-b font-mono text-[11px]">
            <th className="py-1.5 pr-3 font-medium">{t('server.field')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('server.type')}</th>
            <th className="py-1.5 font-medium">{t('server.description')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-line border-b align-top last:border-0">
              <td className="py-2 pr-3 whitespace-nowrap">
                <Code>{row.name}</Code>
                <span className="text-ink-subtle ml-1.5 text-[11px]">
                  {row.required ? t('server.required') : t('server.optional')}
                </span>
              </td>
              <td className="text-ink-muted py-2 pr-3 font-mono text-xs whitespace-nowrap">{row.type}</td>
              <td className="text-ink-muted py-2">
                <Rich text={row.description} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
