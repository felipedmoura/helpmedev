import { useState, type SyntheticEvent } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useDomainRdap } from '_api/hooks/domain';
import { HttpStatus } from '_enums/HttpStatus';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import type { DomainRdapResult } from '_models/Domain';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, Field, Input, Spinner, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { daysUntil, expiryUrgency, normalizeDomainInput, statusLabels } from './domain';

export default function DomainRdap() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const lookup = useDomainRdap();
  const initial = useInitialInput();
  const [domain, setDomain] = useState(initial ?? '');

  const fieldError =
    lookup.error instanceof ApiError && lookup.error.status === HttpStatus.UnprocessableEntity
      ? lookup.error.fieldError('hostname')
      : undefined;
  const requestError = lookup.error && !fieldError ? describeApiError(lookup.error, tc) : undefined;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const hostname = normalizeDomainInput(domain);

    if (hostname) {
      lookup.mutate({ hostname });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={submit} noValidate>
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('domain')} error={fieldError ?? undefined}>
              {(props) => (
                <Input
                  {...props}
                  value={domain}
                  placeholder={t('placeholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  onChange={(event) => {
                    setDomain(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={lookup.isPending || !domain.trim()} className="mt-[22px]">
            {lookup.isPending ? <Spinner label={t('looking')} /> : <Search aria-hidden className="size-4" />}
            {lookup.isPending ? t('looking') : t('lookup')}
          </Button>
        </ToolToolbar>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {lookup.data ? <Result result={lookup.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Result({ result }: { result: DomainRdapResult }) {
  const { t, i18n } = useToolTranslation();
  const [now] = useState(() => Date.now());

  if (result.outcome === 'not_registered') {
    return <Alert tone="warn">{t('notRegistered', { domain: result.domain })}</Alert>;
  }
  if (result.outcome === 'unsupported_tld') {
    return <Alert>{t('unsupportedTld')}</Alert>;
  }

  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeZone: 'UTC' });
  const date = (iso: string | null) =>
    iso && !Number.isNaN(Date.parse(iso)) ? format.format(new Date(iso)) : t('notReported');
  const days = daysUntil(result.expires_at, now);
  const urgency = days === null ? null : expiryUrgency(days);
  const expiry =
    days === null
      ? null
      : days < 0
        ? t('expired', { days: -days })
        : days === 0
          ? t('expiresToday')
          : t('expiresIn', { count: days });
  const dnssec = result.dnssec === null ? t('dnssecUnknown') : result.dnssec ? t('dnssecOn') : t('dnssecOff');

  return (
    <section aria-label={result.domain} className="bg-paper-raised flex flex-col gap-4 rounded-md p-4">
      <h3 className="font-mono text-lg font-semibold break-all">{result.domain}</h3>

      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Row label={t('registrar')}>{result.registrar ?? t('notReported')}</Row>
        <Row label={t('registered')}>{date(result.registered_at)}</Row>
        <Row label={t('expires')}>
          {date(result.expires_at)}
          {expiry && urgency && (
            <Badge tone={urgency === 'ok' ? 'ok' : urgency === 'soon' ? 'warn' : 'danger'} className="ml-2">
              {expiry}
            </Badge>
          )}
        </Row>
        <Row label={t('updated')}>{date(result.updated_at)}</Row>
        <Row label={t('dnssec')}>{dnssec}</Row>
        <Row label={t('nameservers')}>
          {result.nameservers.length > 0 ? (
            <ul className="flex flex-col gap-0.5 font-mono text-sm">
              {result.nameservers.map((server) => (
                <li key={server}>{server}</li>
              ))}
            </ul>
          ) : (
            t('notReported')
          )}
        </Row>
        <Row label={t('status')}>
          <ul className="flex flex-col gap-1">
            {result.status.map((status) => {
              const key = statusLabels[status.toLowerCase()];

              return (
                <li key={status} className="text-sm">
                  <span className="font-mono text-xs">{status}</span>
                  {key && <span className="text-ink-muted"> · {t(`status_${key}`)}</span>}
                </li>
              );
            })}
          </ul>
        </Row>
        {result.source && <Row label={t('source')}>{<span className="font-mono text-xs">{result.source}</span>}</Row>}
      </dl>

      {result.cached && (
        <Text muted className="text-xs">
          {t('cached')}
        </Text>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-ink-muted font-mono text-xs sm:pt-0.5">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
