import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useCepLookup } from '_api/hooks/br';
import { HttpStatus } from '_enums/HttpStatus';
import { useToolTranslation } from '_features/Tools/tool-context';
import { formatCep } from '_features/Tools/Documents/cep';
import { useInitialInput } from '_hooks/app/useInitialInput';
import type { CepResult } from '_models/Br';
import { Alert, CopyButton, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { LookupForm, Row } from './LookupForm';

const normalizeCep = (value: string): string | null => {
  const digits = value.replace(/[\s.-]/g, '');

  return /^\d{8}$/.test(digits) ? digits : null;
};

export default function CepLookup() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const lookup = useCepLookup();
  const initial = useInitialInput();
  const [value, setValue] = useState(initial ?? '');
  const [invalid, setInvalid] = useState(false);

  const serverError =
    lookup.error instanceof ApiError && lookup.error.status === HttpStatus.UnprocessableEntity
      ? lookup.error.fieldError('cep')
      : undefined;
  const requestError = lookup.error && !serverError ? describeApiError(lookup.error, tc) : undefined;

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>
      <LookupForm
        label={t('cep')}
        value={value}
        placeholder="01001-000"
        error={invalid ? t('invalid') : (serverError ?? undefined)}
        pending={lookup.isPending}
        lookupLabel={t('lookup')}
        pendingLabel={t('looking')}
        onChange={(next) => {
          setValue(next);
          setInvalid(false);
        }}
        onSubmit={() => {
          const cep = normalizeCep(value);

          setInvalid(cep === null);
          if (cep) {
            lookup.mutate({ cep });
          }
        }}
      />
      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {lookup.data ? <Result result={lookup.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Result({ result }: { result: CepResult }) {
  const { t } = useToolTranslation();

  if (result.outcome === 'not_found') {
    return <Alert tone="warn">{t('notFound', { cep: formatCep(result.cep) })}</Alert>;
  }

  const line = [result.street, result.neighborhood, `${result.city ?? ''}/${result.state ?? ''}`, formatCep(result.cep)]
    .filter(Boolean)
    .join(', ');

  return (
    <section aria-label={formatCep(result.cep)} className="bg-paper-raised flex flex-col gap-4 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-lg font-semibold">{formatCep(result.cep)}</h3>
        <CopyButton value={line} />
      </div>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Row label={t('street')}>{result.street ?? t('notReported')}</Row>
        <Row label={t('neighborhood')}>{result.neighborhood ?? t('notReported')}</Row>
        <Row label={t('city')}>{result.city ?? t('notReported')}</Row>
        <Row label={t('state')}>{result.state ?? t('notReported')}</Row>
        {result.ibge_city && <Row label={t('ibge')}>{<span className="font-mono">{result.ibge_city}</span>}</Row>}
        {result.latitude && result.longitude && (
          <Row label={t('coordinates')}>
            <span className="font-mono">
              {result.latitude}, {result.longitude}
            </span>
          </Row>
        )}
        {result.source && <Row label={t('source')}>{<span className="font-mono text-xs">{result.source}</span>}</Row>}
      </dl>
      {!result.street && (
        <Text muted className="text-xs">
          {t('generalCep')}
        </Text>
      )}
      {result.cached && (
        <Text muted className="text-xs">
          {t('cached')}
        </Text>
      )}
    </section>
  );
}
