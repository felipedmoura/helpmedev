import type { CSSProperties } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useDnsLookup } from '_api/hooks/dns';
import { DnsLookupStatusInfo } from '_enums/Dns/DnsLookupStatus';
import { dnsRecordTypes, DnsRecordType } from '_enums/Dns/DnsRecordType';
import { HttpStatus } from '_enums/HttpStatus';
import { lookupSchema, type LookupFormInput, type LookupFormOutput } from '_features/Tools/DnsLookup/schema';
import { useToolTranslation } from '_features/Tools/tool-context';
import type { DnsLookupResult } from '_models/Dns';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, Checkbox, CopyButton, Field, Fieldset, Input, Spinner } from '_ui';
import { describeApiError } from '_utils/api-errors';

const defaultValues: LookupFormInput = { hostname: '', types: [DnsRecordType.A, DnsRecordType.AAAA, DnsRecordType.MX] };

export default function DnsLookup() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const lookup = useDnsLookup();

  const form = useForm<LookupFormInput, unknown, LookupFormOutput>({
    resolver: zodResolver(lookupSchema),
    defaultValues,
  });
  const { errors } = form.formState;

  const serverFieldError =
    lookup.error instanceof ApiError && lookup.error.status === HttpStatus.UnprocessableEntity
      ? (lookup.error.fieldError('hostname') ?? lookup.error.fieldError('types'))
      : undefined;
  const requestError = lookup.error && !serverFieldError ? describeApiError(lookup.error, tc) : undefined;

  const onSubmit = form.handleSubmit((values) => {
    lookup.mutate(values);
  });

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-5">
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field
              label={t('hostname')}
              error={errors.hostname?.message ? t(errors.hostname.message) : (serverFieldError ?? undefined)}
            >
              {(props) => (
                <Input
                  {...props}
                  {...form.register('hostname')}
                  placeholder={t('hostnamePlaceholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  inputMode="url"
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={lookup.isPending} className="mt-[22px]">
            {lookup.isPending ? <Spinner label={t('submitting')} /> : <Search aria-hidden className="size-4" />}
            {lookup.isPending ? t('submitting') : t('submit')}
          </Button>
        </ToolToolbar>

        <Fieldset legend={t('types')}>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {dnsRecordTypes.map((type) => (
              <Checkbox key={type} label={type} value={type} {...form.register('types')} />
            ))}
          </div>
          {errors.types?.message && (
            <p role="alert" className="text-danger text-xs font-medium">
              {t(errors.types.message)}
            </p>
          )}
        </Fieldset>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}

      {lookup.data ? <LookupResults result={lookup.data} /> : <p className="text-ink-muted text-sm">{t('empty')}</p>}
    </div>
  );
}

function LookupResults({ result }: { result: DnsLookupResult }) {
  const { t } = useToolTranslation();

  return (
    <section aria-label={t('results')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-mono text-lg font-semibold">{result.hostname}</h3>
        <span className="text-ink-muted font-mono text-xs">
          {t('resolvedIn', { ms: result.duration_ms })}
          {result.cached && ` · ${t('cached')}`}
        </span>
      </div>

      <div className="bg-paper-raised overflow-x-auto rounded-md">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-paper-sunken text-ink-muted font-mono text-xs">
            <tr>
              <th scope="col" className="w-20 px-3 py-2">
                {t('type')}
              </th>
              <th scope="col" className="w-32 px-3 py-2">
                {t('status')}
              </th>
              <th scope="col" className="px-3 py-2">
                {t('value')}
              </th>
            </tr>
          </thead>
          <tbody>
            {result.results.map((typeResult, rowIndex) => (
              <tr
                key={typeResult.type}
                style={{ '--i': rowIndex } as CSSProperties}
                className="reveal border-line hover:bg-paper-sunken/60 border-t align-top transition-colors"
              >
                <th scope="row" className="px-3 py-2.5 font-mono font-semibold">
                  {typeResult.type}
                </th>
                <td className="px-3 py-2.5">
                  <Badge tone={DnsLookupStatusInfo[typeResult.status].tone}>{t(`statuses.${typeResult.status}`)}</Badge>
                </td>
                <td className="px-3 py-2.5">
                  <ul className="flex flex-col gap-1">
                    {typeResult.records.map((record) => (
                      <li key={`${record.priority ?? ''}${record.value}`} className="flex items-start gap-2">
                        <span className="font-mono break-all">{record.value}</span>
                        {record.priority !== null && (
                          <span className="text-ink-muted shrink-0 font-mono text-xs">
                            {t('priority', { priority: record.priority })}
                          </span>
                        )}
                        <CopyButton value={record.value} variant="ghost" className="ml-auto h-6 px-1.5" />
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
