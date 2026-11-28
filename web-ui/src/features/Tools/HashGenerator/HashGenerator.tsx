import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import {
  computeHash,
  encodeDigest,
  hashAlgorithms,
  webCryptoAvailable,
  type DigestEncoding,
  type HashAlgorithm,
} from '_features/Tools/HashGenerator/hash';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Button, CopyButton, Field, Input, Output, Select, TextArea } from '_ui';

type Digests = Partial<Record<HashAlgorithm, string | null>>;

export default function HashGenerator() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const [input, setInput] = useState('');
  const [hmacKey, setHmacKey] = useState('');
  const [encoding, setEncoding] = useState<DigestEncoding>('hex');
  const [digests, setDigests] = useState<Digests>({});
  const supported = webCryptoAvailable();

  useEffect(() => {
    if (!supported) {
      return;
    }

    let cancelled = false;
    const data = new TextEncoder().encode(input);
    const key = hmacKey ? new TextEncoder().encode(hmacKey) : undefined;

    void Promise.all(hashAlgorithms.map((algorithm) => computeHash(algorithm, data, key))).then((results) => {
      if (cancelled) {
        return;
      }
      setDigests(
        Object.fromEntries(
          hashAlgorithms.map((algorithm, index) => {
            const bytes = results[index];

            return [algorithm, bytes ? encodeDigest(bytes, encoding) : null];
          }),
        ),
      );
    });

    return () => {
      cancelled = true;
    };
  }, [input, hmacKey, encoding, supported]);

  if (!supported) {
    return (
      <p role="alert" className="text-danger text-sm font-medium">
        {t('insecureContext')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('encoding')}>
          {(props) => (
            <Select
              {...props}
              value={encoding}
              onChange={(e) => {
                setEncoding(e.target.value as DigestEncoding);
              }}
            >
              <option value="hex">{t('hexLower')}</option>
              <option value="HEX">{t('hexUpper')}</option>
              <option value="base64">Base64</option>
            </Select>
          )}
        </Field>
        <div className="min-w-56 flex-1">
          <Field label={t('hmacKey')} hint={t('hmacHint')}>
            {(props) => (
              <Input
                {...props}
                value={hmacKey}
                autoComplete="off"
                onChange={(e) => {
                  setHmacKey(e.target.value);
                }}
              />
            )}
          </Field>
        </div>
      </ToolToolbar>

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
          value={input}
          placeholder={t('placeholder')}
          className="min-h-36"
          onChange={(e) => {
            setInput(e.target.value);
          }}
        />
      </ToolPane>

      <section aria-label={t('results')} className="bg-paper-raised rounded-md">
        {hashAlgorithms.map((algorithm, rowIndex) => {
          const digest = digests[algorithm];

          return (
            <div
              key={algorithm}
              style={{ '--i': rowIndex } as CSSProperties}
              className="reveal border-line flex flex-col gap-1 border-t px-3 py-2.5 first:border-t-0 sm:flex-row sm:items-center sm:gap-4"
            >
              <span className="w-28 shrink-0 font-mono text-sm font-semibold">
                {hmacKey ? `HMAC-${algorithm}` : algorithm}
              </span>
              {digest === null ? (
                <span className="text-ink-muted flex-1 text-sm">{t('unavailable')}</span>
              ) : (
                <Output aria-label={algorithm} className="flex-1">
                  {digest ?? ''}
                </Output>
              )}
              <CopyButton value={digest ?? ''} variant="ghost" className="self-start sm:self-auto" />
            </div>
          );
        })}
      </section>
      <p className="text-ink-muted text-xs">{t('weakNotice')}</p>
    </div>
  );
}
