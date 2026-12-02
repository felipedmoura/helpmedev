import { useState, type SyntheticEvent } from 'react';
import { KeyRound } from 'lucide-react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, Field, Input, Select, Spinner, TextArea } from '_ui';

import { generate, GenerateError, MAX_DAYS, type Artifact, type Generated, type KeyKind } from './generate';

export default function CertificateGenerator() {
  const { t } = useToolTranslation();
  const [artifact, setArtifact] = useState<Artifact>('csr');
  const [key, setKey] = useState<KeyKind>('ec-p256');
  const [commonName, setCommonName] = useState('');
  const [names, setNames] = useState('');
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('');
  const [days, setDays] = useState('90');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<Generated | null>(null);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    setResult(null);

    try {
      setResult(
        await generate({
          commonName,
          names: names.split(/[\s,]+/),
          organization,
          country: country.trim().toUpperCase() || undefined,
          key,
          artifact,
          days: Number(days),
        }),
      );
    } catch (failure) {
      setError(t(`error_${failure instanceof GenerateError ? failure.code : 'unsupported'}`, { max: MAX_DAYS }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
        <ToolToolbar className="items-start">
          <Field label={t('artifact')}>
            {(props) => (
              <Select
                {...props}
                value={artifact}
                onValueChange={setArtifact}
                options={[
                  { value: 'csr', label: t('artifact_csr') },
                  { value: 'selfSigned', label: t('artifact_selfSigned') },
                ]}
              />
            )}
          </Field>
          <Field label={t('key')}>
            {(props) => (
              <Select
                {...props}
                value={key}
                onValueChange={setKey}
                options={[
                  { value: 'ec-p256', label: 'ECDSA P-256' },
                  { value: 'ec-p384', label: 'ECDSA P-384' },
                  { value: 'rsa-2048', label: 'RSA 2048' },
                  { value: 'rsa-3072', label: 'RSA 3072' },
                ]}
              />
            )}
          </Field>
          {artifact === 'selfSigned' && (
            <Field label={t('days', { max: MAX_DAYS })}>
              {(props) => (
                <Input
                  {...props}
                  inputMode="numeric"
                  value={days}
                  onChange={(event) => {
                    setDays(event.target.value);
                  }}
                />
              )}
            </Field>
          )}
        </ToolToolbar>

        <ToolToolbar className="items-start">
          <Field label={t('commonName')}>
            {(props) => (
              <Input
                {...props}
                value={commonName}
                placeholder="www.example.com"
                autoComplete="off"
                onChange={(event) => {
                  setCommonName(event.target.value);
                }}
              />
            )}
          </Field>
          <Field label={t('organization')}>
            {(props) => (
              <Input
                {...props}
                value={organization}
                autoComplete="off"
                onChange={(event) => {
                  setOrganization(event.target.value);
                }}
              />
            )}
          </Field>
          <Field label={t('country')}>
            {(props) => (
              <Input
                {...props}
                value={country}
                maxLength={2}
                placeholder="BR"
                autoComplete="off"
                onChange={(event) => {
                  setCountry(event.target.value);
                }}
              />
            )}
          </Field>
        </ToolToolbar>

        <Field label={t('names')} hint={t('namesHint')}>
          {(props) => (
            <TextArea
              {...props}
              className="min-h-24"
              value={names}
              placeholder={'www.example.com\n*.example.com\n192.0.2.10'}
              onChange={(event) => {
                setNames(event.target.value);
              }}
            />
          )}
        </Field>

        <div>
          <Button type="submit" variant="primary" disabled={busy || !commonName.trim()}>
            {busy ? <Spinner label={t('generating')} /> : <KeyRound aria-hidden className="size-4" />}
            {busy ? t('generating') : t('generate')}
          </Button>
        </div>
      </form>

      {error && <Alert tone="danger">{error}</Alert>}

      {result && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-mono text-xs font-medium">
                {t(artifact === 'csr' ? 'artifact_csr' : 'artifact_selfSigned')}
              </span>
              <CopyButton value={result.pem} />
            </div>
            <TextArea aria-label={t('output')} value={result.pem} readOnly className="min-h-40" />
          </div>
          <Alert tone="warn">{t('keyWarning')}</Alert>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted font-mono text-xs font-medium">{t('privateKey')}</span>
              <CopyButton value={result.privateKeyPem} />
            </div>
            <TextArea aria-label={t('privateKey')} value={result.privateKeyPem} readOnly className="min-h-40" />
          </div>
        </div>
      )}
    </div>
  );
}
