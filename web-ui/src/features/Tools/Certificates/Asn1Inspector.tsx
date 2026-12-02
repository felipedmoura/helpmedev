import { useMemo, useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { Alert, CopyButton, Field, Select, Text, TextArea } from '_ui';
import { bytesToBase64 } from '_utils/base64';

import { dumpAsn1 } from './asn1';
import { CertificateInput } from './CertificateInput';
import { DerError, parseDer } from './der';
import { readBlocks } from './decode';
import { leafEc } from './samples';
import { toHex, toPem } from './pem';

type Format = 'pem' | 'base64' | 'hex';

export default function Asn1Inspector() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [text, setText] = useState(initial ?? '');
  const [selected, setSelected] = useState(0);
  const [format, setFormat] = useState<Format>('pem');
  const read = useMemo(() => (text.trim() ? readBlocks(text) : null), [text]);
  const block = read?.ok ? (read.blocks[selected] ?? read.blocks[0]) : undefined;

  const view = useMemo(() => {
    if (!block || block.encrypted) {
      return null;
    }

    try {
      return { tree: dumpAsn1(parseDer(block.der)), error: null };
    } catch (error) {
      return { tree: '', error: error instanceof DerError ? error.code : 'invalid' };
    }
  }, [block]);

  const converted = block
    ? format === 'pem'
      ? toPem(block.label === 'DER' ? 'DATA' : block.label, block.der)
      : format === 'base64'
        ? bytesToBase64(block.der)
        : toHex(block.der)
    : '';

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <CertificateInput
        value={text}
        label={t('input')}
        placeholder={t('placeholder')}
        example={leafEc}
        sensitive
        onChange={(value) => {
          setText(value);
          setSelected(0);
        }}
      />

      {!read && <Text muted>{t('empty')}</Text>}
      {read && !read.ok && <Alert tone="danger">{t(`error_${read.error}`)}</Alert>}

      {read?.ok && block && (
        <>
          {read.blocks.length > 1 && (
            <div className="max-w-xl">
              <Select
                aria-label={t('block', { n: selected + 1, total: read.blocks.length })}
                value={String(Math.min(selected, read.blocks.length - 1))}
                onValueChange={(value) => {
                  setSelected(Number(value));
                }}
                options={read.blocks.map((entry, index) => ({
                  value: String(index),
                  label: `${t('block', { n: index + 1, total: read.blocks.length })} · ${entry.label}`,
                }))}
              />
            </div>
          )}

          <Text muted>{t('detected', { label: block.label, count: block.der.length })}</Text>

          {block.encrypted && <Alert tone="warn">{t('encryptedBlock')}</Alert>}
          {view?.error && <Alert tone="danger">{t(`der_${view.error}`)}</Alert>}

          {view && !view.error && (
            <div className="flex flex-col gap-2">
              <div className="flex min-h-8 items-center justify-between gap-2">
                <span className="text-ink-muted font-mono text-xs font-medium">{t('tree')}</span>
                <CopyButton value={view.tree} />
              </div>
              <TextArea
                aria-label={t('tree')}
                value={view.tree}
                readOnly
                wrap="off"
                className="min-h-48 overflow-x-auto"
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="w-56">
                <Field label={t('format')}>
                  {(props) => (
                    <Select
                      {...props}
                      value={format}
                      onValueChange={setFormat}
                      options={[
                        { value: 'pem', label: t('formatPem') },
                        { value: 'base64', label: t('formatBase64') },
                        { value: 'hex', label: t('formatHex') },
                      ]}
                    />
                  )}
                </Field>
              </div>
              <CopyButton value={converted} />
            </div>
            <TextArea aria-label={t('convert')} value={converted} readOnly className="min-h-32 break-all" />
          </div>
        </>
      )}
    </div>
  );
}
