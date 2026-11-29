import { useState, type SyntheticEvent } from 'react';
import { Check, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useDnsReverse } from '_api/hooks/dns';
import { HttpStatus } from '_enums/HttpStatus';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import type { DnsReverseResult } from '_models/Dns';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Field, Input, Spinner, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { normalizeIpInput } from './ip';

export default function ReverseDns() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const reverse = useDnsReverse();
  const initial = useInitialInput();
  const [ip, setIp] = useState(initial ?? '');

  const fieldError =
    reverse.error instanceof ApiError && reverse.error.status === HttpStatus.UnprocessableEntity
      ? reverse.error.fieldError('ip')
      : undefined;
  const requestError = reverse.error && !fieldError ? describeApiError(reverse.error, tc) : undefined;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const value = normalizeIpInput(ip);

    if (value) {
      reverse.mutate({ ip: value });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={submit} noValidate>
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('ip')} error={fieldError ?? undefined}>
              {(props) => (
                <Input
                  {...props}
                  value={ip}
                  placeholder={t('placeholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  inputMode="decimal"
                  onChange={(event) => {
                    setIp(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={reverse.isPending || !ip.trim()} className="mt-[22px]">
            {reverse.isPending ? <Spinner label={t('looking')} /> : <Search aria-hidden className="size-4" />}
            {reverse.isPending ? t('looking') : t('lookup')}
          </Button>
        </ToolToolbar>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {reverse.data ? <Result result={reverse.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Result({ result }: { result: DnsReverseResult }) {
  const { t } = useToolTranslation();

  return (
    <section aria-label={result.ip} className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-mono text-lg font-semibold break-all">{result.ip}</h3>
        <span className="text-ink-muted font-mono text-xs">
          {t('resolvedIn', { ms: result.duration_ms })}
          {result.cached && ` · ${t('cached')}`}
        </span>
      </div>

      {result.names.length === 0 ? (
        <Text muted>{t(`status_${result.status}`)}</Text>
      ) : (
        <ul aria-label={t('names')} className="flex flex-col gap-2">
          {result.names.map((entry) => (
            <li key={entry.name} className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm break-all">{entry.name}</span>
              <Badge
                tone={entry.confirmed ? 'ok' : 'warn'}
                title={entry.confirmed ? t('confirmedHint') : t('unconfirmedHint')}
              >
                {entry.confirmed ? <Check aria-hidden className="size-3" /> : <X aria-hidden className="size-3" />}
                {entry.confirmed ? t('confirmed') : t('unconfirmed')}
              </Badge>
              <CopyButton value={entry.name} variant="ghost" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
