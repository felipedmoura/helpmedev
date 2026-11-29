import { useState, type SyntheticEvent } from 'react';
import { ArrowDown, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useWebInspect } from '_api/hooks/web';
import { HttpStatus } from '_enums/HttpStatus';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import type { TlsInfo, WebHop, WebInspectResult } from '_models/Web';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, Field, Input, Spinner, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { certificateHealth, downgrades, missingSecurityHeaders, normalizeUrlInput, securityHeaders } from './analysis';

const statusTone = (status: number | null) =>
  status === null ? 'danger' : status < 300 ? 'ok' : status < 400 ? 'accent' : status < 500 ? 'warn' : 'danger';

export default function WebInspect() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const inspect = useWebInspect();
  const initial = useInitialInput();
  const [url, setUrl] = useState(initial ?? '');

  const fieldError =
    inspect.error instanceof ApiError && inspect.error.status === HttpStatus.UnprocessableEntity
      ? inspect.error.fieldError('url')
      : undefined;
  const requestError = inspect.error && !fieldError ? describeApiError(inspect.error, tc) : undefined;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();

    if (normalizeUrlInput(url)) {
      inspect.mutate({ url: normalizeUrlInput(url) });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={submit} noValidate>
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('url')} error={fieldError ?? undefined}>
              {(props) => (
                <Input
                  {...props}
                  value={url}
                  placeholder={t('placeholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  inputMode="url"
                  onChange={(event) => {
                    setUrl(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={inspect.isPending || !url.trim()} className="mt-[22px]">
            {inspect.isPending ? <Spinner label={t('inspecting')} /> : <Search aria-hidden className="size-4" />}
            {inspect.isPending ? t('inspecting') : t('inspect')}
          </Button>
        </ToolToolbar>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {inspect.data ? <Report result={inspect.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Report({ result }: { result: WebInspectResult }) {
  const { t } = useToolTranslation();
  const last = result.hops[result.hops.length - 1];
  const missing = last ? missingSecurityHeaders(last) : [];

  return (
    <section aria-label={t('summary')} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-ink-muted font-mono text-xs">{t('summary')}</span>
        <span className="font-mono text-sm break-all">{result.final_url}</span>
        <span className="text-ink-muted font-mono text-xs">
          {t('hopCount', { count: result.hops.length })} · {t('totalTime', { ms: result.duration_ms })}
        </span>
      </div>

      {result.too_many_redirects && <Alert tone="warn">{t('tooManyRedirects')}</Alert>}
      {downgrades(result.hops) && <Alert tone="warn">{t('downgrade')}</Alert>}
      {missing.length > 0 && (
        <Alert tone="warn">
          {t('missingHeaders')} <span className="font-mono">{missing.join(', ')}</span>
        </Alert>
      )}

      <ol className="flex flex-col gap-3">
        {result.hops.map((hop, index) => (
          <li key={`${String(index)}-${hop.url}`} className="flex flex-col gap-3">
            <HopCard hop={hop} />
            {index < result.hops.length - 1 && <ArrowDown aria-hidden className="text-ink-subtle mx-auto size-4" />}
          </li>
        ))}
      </ol>
    </section>
  );
}

function HopCard({ hop }: { hop: WebHop }) {
  const { t } = useToolTranslation();
  const headerEntries = Object.entries(hop.headers).sort(([a], [b]) => a.localeCompare(b));

  return (
    <article className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(hop.status)}>
          {hop.status === null ? '—' : `${String(hop.status)} ${hop.status_text ?? ''}`.trim()}
        </Badge>
        {hop.protocol && <span className="text-ink-muted font-mono text-xs">{hop.protocol}</span>}
        <span className="text-ink-muted font-mono text-xs">{hop.duration_ms} ms</span>
      </div>
      <span className="font-mono text-sm break-all">{hop.url}</span>
      {hop.location && (
        <span className="text-ink-muted font-mono text-xs break-all">
          {t('redirectsTo')}: {hop.location}
        </span>
      )}
      {hop.error && <Alert tone="danger">{t(`error_${hop.error}`)}</Alert>}

      {hop.tls && <Certificate tls={hop.tls} />}

      {headerEntries.length > 0 && (
        <details className="text-sm">
          <summary className="text-ink-muted hover:text-ink cursor-pointer font-mono text-xs">
            {t('headers', { count: headerEntries.length })}
          </summary>
          <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,14rem)_1fr]">
            {headerEntries.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="font-mono text-xs font-semibold break-all">
                  {name}
                  {(securityHeaders as readonly string[]).includes(name) && (
                    <Badge tone="ok" className="ml-2">
                      ✓
                    </Badge>
                  )}
                </dt>
                <dd className="font-mono text-xs break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </article>
  );
}

function Certificate({ tls }: { tls: TlsInfo }) {
  const { t, i18n } = useToolTranslation();
  const health = certificateHealth(tls.trusted, tls.days_left);
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const tone = { ok: 'ok', soon: 'warn', expired: 'danger', untrusted: 'danger' } as const;
  const label = {
    ok: t('trusted'),
    soon: t('expiringSoon'),
    expired: t('expired'),
    untrusted: t('untrusted'),
  } as const;
  const rows: [string, string][] = [
    [t('subject'), tls.subject],
    [t('issuer'), tls.issuer],
    [t('validity'), `${format.format(new Date(tls.not_before))} → ${format.format(new Date(tls.not_after))}`],
    [t('names'), tls.dns_names.join(', ')],
    [t('key'), `${tls.key_type} · ${tls.signature_algorithm}`],
    [t('protocolVersion'), `${tls.version} · ${tls.cipher_suite}`],
    [t('chain'), String(tls.chain_length)],
    [t('fingerprint'), tls.sha256],
  ];

  return (
    <section aria-label={t('tls')} className="bg-paper-sunken flex flex-col gap-2 rounded-sm p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs font-semibold">{t('tls')}</span>
        <Badge tone={tone[health]}>{label[health]}</Badge>
        <span className="text-ink-muted font-mono text-xs">
          {tls.days_left >= 0 ? t('daysLeft', { days: tls.days_left }) : t('daysAgo', { days: -tls.days_left })}
        </span>
      </div>
      {tls.verify_error && (
        <p className="text-danger font-mono text-xs">
          {t('verifyError')}: {tls.verify_error}
        </p>
      )}
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,9rem)_1fr]">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-ink-muted font-mono text-xs">{name}</dt>
            <dd className="font-mono text-xs break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
