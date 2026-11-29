import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useCnpjLookup } from '_api/hooks/br';
import { HttpStatus } from '_enums/HttpStatus';
import { useToolTranslation } from '_features/Tools/tool-context';
import { formatCep } from '_features/Tools/Documents/cep';
import { formatCnpj, isValidCnpj, normalizeCnpj } from '_features/Tools/Documents/cnpj';
import { useInitialInput } from '_hooks/app/useInitialInput';
import type { CnpjResult } from '_models/Br';
import { Alert, Badge, CopyButton, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { LookupForm, Row } from './LookupForm';

export default function CnpjLookup() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const lookup = useCnpjLookup();
  const initial = useInitialInput();
  const [value, setValue] = useState(initial ?? '');
  const [invalid, setInvalid] = useState(false);

  const serverError =
    lookup.error instanceof ApiError && lookup.error.status === HttpStatus.UnprocessableEntity
      ? lookup.error.fieldError('cnpj')
      : undefined;
  const requestError = lookup.error && !serverError ? describeApiError(lookup.error, tc) : undefined;

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>
      <LookupForm
        label={t('cnpj')}
        value={value}
        placeholder="00.000.000/0001-91"
        error={invalid ? t('invalid') : (serverError ?? undefined)}
        pending={lookup.isPending}
        lookupLabel={t('lookup')}
        pendingLabel={t('looking')}
        onChange={(next) => {
          setValue(next);
          setInvalid(false);
        }}
        onSubmit={() => {
          const valid = isValidCnpj(value);

          setInvalid(!valid);
          if (valid) {
            lookup.mutate({ cnpj: normalizeCnpj(value) });
          }
        }}
      />
      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {lookup.data ? <Result result={lookup.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Result({ result }: { result: CnpjResult }) {
  const { t, i18n } = useToolTranslation();

  if (result.outcome === 'not_found') {
    return <Alert tone="warn">{t('notFound', { cnpj: formatCnpj(result.cnpj) })}</Alert>;
  }

  const date = (value: string | null) =>
    value && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeZone: 'UTC' }).format(
          new Date(`${value}T00:00:00Z`),
        )
      : (value ?? t('notReported'));
  const flag = (value: boolean | null) => (value === null ? t('notReported') : value ? t('yes') : t('no'));
  const address = result.address;
  const addressLine = [
    [address.street, address.number].filter(Boolean).join(', '),
    address.complement,
    address.district,
    [address.city, address.state].filter(Boolean).join('/'),
    address.cep && formatCep(address.cep),
  ]
    .filter(Boolean)
    .join(' · ');
  const active = result.status?.toUpperCase() === 'ATIVA';

  return (
    <section aria-label={formatCnpj(result.cnpj)} className="flex flex-col gap-4">
      <div className="bg-paper-raised flex flex-col gap-4 rounded-md p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">{result.legal_name}</h3>
          {result.status && <Badge tone={active ? 'ok' : 'danger'}>{result.status}</Badge>}
          {result.branch && <Badge>{result.branch}</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <code className="font-mono text-sm">{formatCnpj(result.cnpj)}</code>
          <CopyButton value={formatCnpj(result.cnpj)} />
        </div>
        <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,11rem)_1fr]">
          {result.trade_name && <Row label={t('tradeName')}>{result.trade_name}</Row>}
          <Row label={t('statusSince')}>
            {date(result.status_date)}
            {result.status_reason && <span className="text-ink-muted"> · {result.status_reason}</span>}
          </Row>
          <Row label={t('openedOn')}>{date(result.opened_on)}</Row>
          <Row label={t('legalNature')}>{result.legal_nature ?? t('notReported')}</Row>
          <Row label={t('size')}>{result.size ?? t('notReported')}</Row>
          <Row label={t('shareCapital')}>
            {result.share_capital === null
              ? t('notReported')
              : new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL' }).format(
                  result.share_capital,
                )}
          </Row>
          <Row label={t('simples')}>{flag(result.simples)}</Row>
          <Row label={t('mei')}>{flag(result.mei)}</Row>
          <Row label={t('address')}>{addressLine || t('notReported')}</Row>
          {result.phone && <Row label={t('phone')}>{<span className="font-mono">{result.phone}</span>}</Row>}
          {result.email && <Row label={t('email')}>{result.email}</Row>}
        </dl>
      </div>

      <div className="bg-paper-raised flex flex-col gap-2 rounded-md p-4">
        <h4 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{t('activities')}</h4>
        <ul className="flex flex-col gap-1 text-sm">
          {result.main_activity && (
            <li>
              <span className="font-mono text-xs">{result.main_activity.code}</span> {result.main_activity.description}{' '}
              <Badge tone="accent">{t('main')}</Badge>
            </li>
          )}
          {result.secondary_activities.map((activity) => (
            <li key={activity.code} className="text-ink-muted">
              <span className="font-mono text-xs">{activity.code}</span> {activity.description}
            </li>
          ))}
        </ul>
      </div>

      {result.partners.length > 0 && (
        <div className="bg-paper-raised flex flex-col gap-2 rounded-md p-4">
          <h4 className="text-ink-muted font-mono text-xs tracking-wide uppercase">
            {t('partners', { count: result.partners.length })}
          </h4>
          <ul className="flex flex-col gap-1.5 text-sm">
            {result.partners.map((partner) => (
              <li key={`${partner.name}|${partner.role ?? ''}`}>
                <span className="font-medium">{partner.name}</span>
                <span className="text-ink-muted">
                  {[partner.role, partner.since && t('since', { date: date(partner.since) }), partner.age_range]
                    .filter(Boolean)
                    .map((item) => ` · ${String(item)}`)
                    .join('')}
                </span>
              </li>
            ))}
          </ul>
          <Text muted className="text-xs">
            {t('partnersNote')}
          </Text>
        </div>
      )}

      {result.cached && (
        <Text muted className="text-xs">
          {t('cached')}
        </Text>
      )}
    </section>
  );
}
