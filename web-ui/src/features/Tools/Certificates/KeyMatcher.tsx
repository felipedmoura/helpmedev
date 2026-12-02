import { useEffect, useMemo, useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { Alert, Badge, type BadgeTone, Text } from '_ui';

import { CertificateInput } from './CertificateInput';
import { readBlocks } from './decode';
import { csrRsa, leafRsa } from './samples';
import { describeMaterial, groupByKey, type Material } from './keys';

const EXAMPLE = `${leafRsa}${csrRsa}`;
const kindTone: Record<string, BadgeTone> = {
  certificate: 'accent',
  csr: 'accent',
  privateKey: 'warn',
  publicKey: 'muted',
};

type Analysis = { text: string; items: Material[] } | { text: string; error: string };

export default function KeyMatcher() {
  const { t } = useToolTranslation();
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const blocks = useMemo(() => (text.trim() ? readBlocks(text) : null), [text]);

  useEffect(() => {
    if (!blocks?.ok) {
      return;
    }

    let current = true;

    void Promise.all(blocks.blocks.map(describeMaterial)).then((items) => {
      if (current) {
        setAnalysis({ text, items });
      }
    });

    return () => {
      current = false;
    };
  }, [blocks, text]);

  const result = analysis && analysis.text === text && 'items' in analysis ? analysis.items : null;
  const groups = result ? groupByKey(result) : [];
  const withKey = groups.reduce((sum, group) => sum + group.members.length, 0);
  const letterOf = (index: number) => {
    const group = groups.findIndex((entry) => entry.members.includes(index));

    return group < 0 ? null : String.fromCharCode(65 + (group % 26));
  };

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>
      <Alert tone="warn">{t('keyWarning')}</Alert>

      <CertificateInput
        value={text}
        label={t('input')}
        placeholder={t('placeholder')}
        example={EXAMPLE}
        append
        sensitive
        className="min-h-64"
        onChange={setText}
      />

      {!blocks && <Text muted>{t('empty')}</Text>}
      {blocks && !blocks.ok && <Alert tone="danger">{t(`error_${blocks.error}`)}</Alert>}
      {result && (
        <>
          {withKey < 2 ? (
            <Alert>{t('verdict_single')}</Alert>
          ) : groups.length === 1 ? (
            <Alert>{t('verdict_match', { count: withKey })}</Alert>
          ) : (
            <Alert tone="danger">{t('verdict_mismatch', { count: groups.length })}</Alert>
          )}

          <ol className="flex flex-col gap-3">
            {result.map((item, index) => {
              const letter = letterOf(index);

              return (
                <li
                  key={`${String(index)}-${item.keyFingerprint ?? item.problem ?? ''}`}
                  className="bg-paper-raised flex flex-col gap-1.5 rounded-md p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="muted">{t('item', { n: index + 1 })}</Badge>
                    <Badge tone={kindTone[item.kind ?? ''] ?? 'muted'}>{t(`kind_${item.kind ?? 'unknown'}`)}</Badge>
                    {letter && groups.length > 1 && <Badge tone="accent">{t('group', { letter })}</Badge>}
                  </div>
                  {item.label && <div className="font-mono break-all">{item.label}</div>}
                  {item.publicKey && (
                    <div className="text-ink-muted font-mono text-xs">
                      {item.publicKey.algorithm}
                      {item.publicKey.bits !== null && ` ${String(item.publicKey.bits)}`}
                      {item.publicKey.curve && ` · ${item.publicKey.curve}`}
                    </div>
                  )}
                  {item.keyFingerprint && (
                    <div className="text-ink-muted font-mono text-xs break-all">
                      {t('keyFingerprint')}: {item.keyFingerprint}
                    </div>
                  )}
                  {item.problem && <div className="text-warn text-xs font-medium">{t(`problem_${item.problem}`)}</div>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
