import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useTlsCheck } from '_api/hooks/tls';
import { HttpStatus } from '_enums/HttpStatus';
import { handoffPath, MAX_HANDOFF_LENGTH } from '_features/Tools/Detect/input-tools';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { toolPath } from '_hooks/app/links';
import type { TlsCertificate, TlsCheckResult } from '_models/Tls';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Field, Input, Spinner, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { chainPem, findTlsIssues, parseTlsTarget, protocolRisk } from './tls';

export default function TlsCheck() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const check = useTlsCheck();
  const initial = useInitialInput();
  const [host, setHost] = useState(initial ?? '');
  const [invalid, setInvalid] = useState(false);

  const fieldError =
    check.error instanceof ApiError && check.error.status === HttpStatus.UnprocessableEntity
      ? (check.error.fieldError('hostname') ?? check.error.fieldError('port'))
      : undefined;
  const requestError = check.error && !fieldError ? describeApiError(check.error, tc) : undefined;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const target = parseTlsTarget(host);

    setInvalid(target === null);

    if (target) {
      check.mutate({ hostname: target.hostname, ...(target.port !== undefined && { port: target.port }) });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={submit} noValidate>
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('host')} error={invalid ? t('invalid') : (fieldError ?? undefined)}>
              {(props) => (
                <Input
                  {...props}
                  value={host}
                  placeholder={t('placeholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  onChange={(event) => {
                    setHost(event.target.value);
                    setInvalid(false);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={check.isPending || !host.trim()} className="mt-[22px]">
            {check.isPending ? <Spinner label={t('checking')} /> : <ShieldCheck aria-hidden className="size-4" />}
            {check.isPending ? t('checking') : t('check')}
          </Button>
        </ToolToolbar>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {check.data ? <Report result={check.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Report({ result }: { result: TlsCheckResult }) {
  const { t } = useToolTranslation();

  if (result.error || !result.session || !result.trust) {
    return <Alert tone="danger">{t(`error_${result.error ?? 'tls_failed'}`)}</Alert>;
  }

  const issues = findTlsIssues(result);
  const bundle = chainPem(result.chain);
  const handoff = handoffPath(toolPath('certificate-chain'), bundle);
  const rows: [string, string][] = [
    [t('version'), result.session.version],
    [t('cipher'), result.session.cipher_suite],
    [t('alpn'), result.session.alpn ?? t('none')],
    [t('ocsp'), t(result.session.ocsp_stapled ? 'yes' : 'no')],
  ];

  return (
    <section aria-label={t('summary')} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold">
          {result.host}:{result.port}
        </span>
        <Badge tone={result.trust.trusted ? 'ok' : 'danger'}>
          {t(result.trust.trusted ? 'trusted' : 'notTrusted')}
        </Badge>
        <Badge tone={result.trust.hostname_matches ? 'ok' : 'danger'}>
          {t(result.trust.hostname_matches ? 'hostnameOk' : 'hostnameBad')}
        </Badge>
        <span className="text-ink-muted font-mono text-xs">{t('duration', { ms: result.duration_ms })}</span>
      </div>

      {issues.length > 0 && (
        <div className="flex flex-col gap-2">
          {issues.map((issue) => (
            <Alert key={issue.id} tone={issue.tone === 'info' ? 'info' : issue.tone}>
              {t(`finding_${issue.id}`, {
                ...issue.values,
                reason: issue.values?.reason ? t(`reason_${String(issue.values.reason)}`) : undefined,
              })}
            </Alert>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bg-paper-raised flex flex-col gap-2 rounded-md p-4">
          <h3 className="text-ink-muted font-mono text-xs font-medium">{t('session')}</h3>
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,9rem)_1fr]">
            {rows.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-ink-muted font-mono text-xs">{name}</dt>
                <dd className="font-mono text-xs break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="bg-paper-raised flex flex-col gap-2 rounded-md p-4">
          <h3 className="text-ink-muted font-mono text-xs font-medium">{t('protocols')}</h3>
          <ul className="flex flex-col gap-1.5">
            {result.protocols.map((protocol) => {
              const legacy = protocolRisk(protocol.name) === 'legacy';

              return (
                <li key={protocol.name} className="flex items-center justify-between gap-2 font-mono text-xs">
                  <span>{protocol.name}</span>
                  <Badge tone={protocol.supported ? (legacy ? 'warn' : 'ok') : 'muted'}>
                    {t(protocol.supported ? 'accepted' : 'refused')}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-ink-muted font-mono text-xs font-medium">{t('chain', { count: result.chain.length })}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={bundle} aria-label={t('copyChain')} />
            {bundle.length <= MAX_HANDOFF_LENGTH ? (
              <Link to={handoff} className="text-accent-ink font-mono text-xs underline-offset-2 hover:underline">
                {t('analyzeChain')}
              </Link>
            ) : (
              <span className="text-ink-subtle font-mono text-xs">{t('analyzeChainManual')}</span>
            )}
          </div>
        </div>
        <ol className="flex flex-col gap-3">
          {result.chain.map((certificate, index) => (
            <li key={certificate.sha256}>
              <CertificateCard certificate={certificate} index={index} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CertificateCard({ certificate, index }: { certificate: TlsCertificate; index: number }) {
  const { t, i18n } = useToolTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const expired = certificate.days_left < 0;
  const names = [...certificate.dns_names, ...certificate.ip_addresses];
  const rows: [string, string][] = [
    [t('subject'), certificate.subject],
    [t('issuer'), certificate.issuer],
    [
      t('validity'),
      `${format.format(new Date(certificate.not_before))} → ${format.format(new Date(certificate.not_after))}`,
    ],
    ...(names.length > 0 ? ([[t('names'), names.join(', ')]] as [string, string][]) : []),
    [t('key'), `${certificate.key_type} · ${certificate.signature_algorithm}`],
    [t('serial'), certificate.serial],
    [t('fingerprint'), certificate.sha256],
  ];

  return (
    <article className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{t('certificateNumber', { n: index + 1 })}</Badge>
        {certificate.is_ca && <Badge tone="muted">{t('ca')}</Badge>}
        <Badge tone={expired ? 'danger' : certificate.days_left <= 14 ? 'warn' : 'ok'}>
          {expired
            ? t('expiredAgo', { count: -certificate.days_left })
            : t('expiresIn', { count: certificate.days_left })}
        </Badge>
        <span className="ml-auto">
          <CopyButton value={certificate.pem} aria-label={t('copyPem')} />
        </span>
      </div>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,9rem)_1fr]">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-ink-muted font-mono text-xs">{name}</dt>
            <dd className="font-mono text-xs break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
