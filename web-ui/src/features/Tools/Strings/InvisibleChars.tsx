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
import { Badge, Button, CopyButton, Text, TextArea } from '_ui';

import { cleanText, codeOf, findSpecialChars, segments, type SpecialCategory } from './invisible';

const options: readonly OptionDef[] = [{ kind: 'checkbox', key: 'homoglyphs', label: 'fixHomoglyphs', default: true }];
const SAMPLE = 'user​@example.com\nprice: 100\npаypal.com\n';
/** Rendering every character as an element gets slow; past this, only the list is shown. */
const MAX_HIGHLIGHT = 20_000;
const tones: Record<SpecialCategory, 'warn' | 'danger' | 'accent' | 'neutral'> = {
  zeroWidth: 'warn',
  space: 'accent',
  bidi: 'danger',
  control: 'danger',
  homoglyph: 'danger',
  tag: 'danger',
};

export function InvisibleChars() {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const initial = useInitialInput();
  const [values, setValues] = useState(shared.values);
  const [input, setInput] = useState(shared.input ?? initial ?? SAMPLE);
  const found = useMemo(() => findSpecialChars(input), [input]);
  const cleaned = useMemo(
    () => cleanText(input, { homoglyphs: asBoolean(values.homoglyphs) }),
    [input, values.homoglyphs],
  );
  const counts = found.reduce<Partial<Record<SpecialCategory, number>>>(
    (all, item) => ({ ...all, [item.category]: (all[item.category] ?? 0) + 1 }),
    {},
  );

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} input={input} />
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
            className="min-h-48"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane
          title={t('cleaned')}
          actions={
            <>
              <SendTo text={cleaned} />
              <CopyButton value={cleaned} />
            </>
          }
        >
          <TextArea aria-label={t('cleaned')} value={cleaned} readOnly className="min-h-48" />
        </ToolPane>
      </ToolPanes>

      <section aria-label={t('findings')} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {found.length === 0 ? (
            <Badge tone="ok">{t('nothingFound')}</Badge>
          ) : (
            (Object.keys(counts) as SpecialCategory[]).map((category) => (
              <Badge key={category} tone={tones[category]}>
                {t(`category_${category}`)}: {counts[category]}
              </Badge>
            ))
          )}
        </div>

        {found.length > 0 && input.length <= MAX_HIGHLIGHT && (
          <ToolPane title={t('highlighted')}>
            <p className="bg-paper-raised rounded-sm p-3 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
              {segments(input, found).map((part, index) =>
                part.special ? (
                  <mark
                    key={`${String(index)}-${String(part.special.index)}`}
                    title={`${codeOf(part.special)} ${part.special.name}`}
                    className="bg-warn-soft text-warn rounded-sm px-0.5 text-xs font-semibold"
                  >
                    {part.special.category === 'homoglyph' ? part.text : `⟨${codeOf(part.special)}⟩`}
                  </mark>
                ) : (
                  <span key={`${String(index)}-plain`}>{part.text}</span>
                ),
              )}
            </p>
          </ToolPane>
        )}

        {found.length > 0 && (
          <div className="bg-paper-raised overflow-x-auto rounded-md">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{t('findings')}</caption>
              <thead className="bg-paper-sunken text-ink-muted font-mono text-xs">
                <tr>
                  <th scope="col" className="px-3 py-2">
                    {t('position')}
                  </th>
                  <th scope="col" className="px-3 py-2">
                    {t('code')}
                  </th>
                  <th scope="col" className="px-3 py-2">
                    {t('charName')}
                  </th>
                  <th scope="col" className="px-3 py-2">
                    {t('category')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {found.slice(0, 200).map((item) => (
                  <tr key={item.index} className="border-line border-t">
                    <td className="px-3 py-1.5 font-mono text-xs">{item.index}</td>
                    <td className="px-3 py-1.5 font-mono text-xs">{codeOf(item)}</td>
                    <td className="px-3 py-1.5 font-mono text-xs">
                      {item.name}
                      {item.looksLike && ` → ${item.looksLike}`}
                    </td>
                    <td className="px-3 py-1.5 text-xs">{t(`category_${item.category}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {found.length > 200 && (
              <Text muted className="px-3 py-2 text-xs">
                {t('truncated', { count: found.length })}
              </Text>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
