import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { FileCheck2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  computeHash,
  encodeDigest,
  hashAlgorithms,
  matchingAlgorithms,
  webCryptoAvailable,
  type DigestEncoding,
  type HashAlgorithm,
} from '_features/Tools/HashGenerator/hash';
import { useFileErrorMessage } from '_hooks/ui/useFileErrorMessage';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Field, FilePicker, Input, Output, Select, TextArea } from '_ui';
import { formatBytes, MAX_BINARY_FILE_BYTES, readBytesFile } from '_utils/file';

type RawDigests = Partial<Record<HashAlgorithm, Uint8Array | null>>;

interface LoadedFile {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

export default function HashGenerator() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? '');
  const [hmacKey, setHmacKey] = useState('');
  const [encoding, setEncoding] = useState<DigestEncoding>('hex');
  const [raw, setRaw] = useState<RawDigests>({});
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [expected, setExpected] = useState('');
  const fileMessage = useFileErrorMessage();
  const supported = webCryptoAvailable();

  useEffect(() => {
    if (!supported) {
      return;
    }

    let cancelled = false;
    const data = file?.bytes ?? new TextEncoder().encode(input);
    const key = hmacKey ? new TextEncoder().encode(hmacKey) : undefined;

    void Promise.all(hashAlgorithms.map((algorithm) => computeHash(algorithm, data, key))).then((results) => {
      if (cancelled) {
        return;
      }
      setRaw(Object.fromEntries(hashAlgorithms.map((algorithm, index) => [algorithm, results[index] ?? null])));
    });

    return () => {
      cancelled = true;
    };
  }, [input, file, hmacKey, supported]);

  const digests = useMemo(
    () =>
      Object.fromEntries(
        hashAlgorithms.map((algorithm) => {
          const bytes = raw[algorithm];

          return [algorithm, bytes ? encodeDigest(bytes, encoding) : bytes];
        }),
      ) as Partial<Record<HashAlgorithm, string | null>>,
    [raw, encoding],
  );
  const matches = useMemo(() => matchingAlgorithms(expected, raw), [expected, raw]);

  const loadFile = async (picked: File) => {
    const result = await readBytesFile(picked);

    if (result.ok) {
      setFileError(undefined);
      setFile({ name: result.name, bytes: result.value });
    } else {
      setFileError(fileMessage(result.reason, MAX_BINARY_FILE_BYTES));
    }
  };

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
              onValueChange={setEncoding}
              options={[
                { value: 'hex', label: t('hexLower') },
                { value: 'HEX', label: t('hexUpper') },
                { value: 'base64', label: 'Base64' },
              ]}
            />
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
        title={file ? t('file') : t('input')}
        actions={
          file ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setFile(null);
              }}
            >
              <X aria-hidden className="size-3.5" />
              {t('removeFile')}
            </Button>
          ) : (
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
          )
        }
      >
        {file ? (
          <div className="bg-paper-sunken flex items-center gap-2 rounded-sm px-3 py-3 font-mono text-sm">
            <FileCheck2 aria-hidden className="text-ok size-4 shrink-0" />
            <span className="min-w-0 flex-1 break-all">{file.name}</span>
            <span className="text-ink-muted shrink-0 text-xs">{formatBytes(file.bytes.length)}</span>
          </div>
        ) : (
          <>
            <TextArea
              aria-label={t('input')}
              value={input}
              placeholder={t('placeholder')}
              className="min-h-36"
              onChange={(e) => {
                setInput(e.target.value);
              }}
            />
            <div className="-mt-1 flex flex-wrap items-center gap-x-2 text-xs">
              <FilePicker onFile={(picked) => void loadFile(picked)}>{t('chooseFile')}</FilePicker>
              <span className="text-ink-subtle">{t('fileHint')}</span>
            </div>
          </>
        )}
        {fileError && <Alert tone="danger">{fileError}</Alert>}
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
      <ToolPane title={t('compare')}>
        <Input
          aria-label={t('compare')}
          value={expected}
          autoComplete="off"
          placeholder={t('comparePlaceholder')}
          onChange={(e) => {
            setExpected(e.target.value);
          }}
        />
        {expected.trim() && (
          <div aria-live="polite" className="flex flex-wrap items-center gap-2">
            {matches.length > 0 ? (
              matches.map((algorithm) => (
                <Badge key={algorithm} tone="ok">
                  {t('match', { algorithm: hmacKey ? `HMAC-${algorithm}` : algorithm })}
                </Badge>
              ))
            ) : (
              <Badge tone="danger">{t('noMatch')}</Badge>
            )}
          </div>
        )}
      </ToolPane>
      <p className="text-ink-muted text-xs">{t('weakNotice')}</p>
    </div>
  );
}
