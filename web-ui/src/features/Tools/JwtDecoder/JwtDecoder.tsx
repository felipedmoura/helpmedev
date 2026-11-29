import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { decodeJwt, tokenStatus, type ClaimStatus } from '_features/Tools/JwtDecoder/jwt';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes } from '_layout/tool';
import { Alert, Badge, type BadgeTone, Button, CopyButton, TextArea } from '_ui';

const SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMiwiZXhwIjo0MTAyNDQ0ODAwfQ.c2FtcGxlLXNpZ25hdHVyZS1ub3QtYS1zZWNyZXQ';

const statusTone: Record<ClaimStatus, BadgeTone> = { valid: 'ok', expired: 'danger', notYetValid: 'warn' };

export default function JwtDecoder() {
  const { t } = useToolTranslation();
  const { t: tc, i18n } = useTranslation();
  const initial = useInitialInput();
  const [token, setToken] = useState(initial ?? SAMPLE);
  const result = useMemo(() => (token.trim() ? decodeJwt(token) : null), [token]);

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'long' }),
    [i18n.resolvedLanguage],
  );

  const header = result?.ok ? JSON.stringify(result.header, null, 2) : '';
  const payload = result?.ok ? JSON.stringify(result.payload, null, 2) : '';
  const status = result?.ok ? tokenStatus(result.timeClaims) : null;
  const algorithm = result?.ok && typeof result.header.alg === 'string' ? result.header.alg : null;

  return (
    <div className="flex flex-col gap-5">
      <Alert tone="warn">{t('notVerified')}</Alert>

      <ToolPane
        title={t('token')}
        actions={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setToken('');
            }}
            disabled={!token}
          >
            {tc('actions.clear')}
          </Button>
        }
      >
        <TextArea
          aria-label={t('token')}
          aria-invalid={result && !result.ok ? true : undefined}
          value={token}
          placeholder={t('placeholder')}
          onChange={(e) => {
            setToken(e.target.value);
          }}
          className="min-h-28 break-all"
        />
        {result && !result.ok && (
          <p role="alert" className="text-danger font-mono text-xs font-medium">
            {t(`invalid.${result.reason}`)}
          </p>
        )}
      </ToolPane>

      {result?.ok && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {status && <Badge tone={statusTone[status]}>{t(`status.${status}`)}</Badge>}
            {algorithm && (
              <Badge tone={algorithm.toLowerCase() === 'none' ? 'danger' : 'neutral'}>alg: {algorithm}</Badge>
            )}
            {algorithm?.toLowerCase() === 'none' && (
              <span className="text-danger text-xs font-medium">{t('algNone')}</span>
            )}
          </div>

          <ToolPanes>
            <ToolPane title={t('header')} actions={<CopyButton value={header} />}>
              <TextArea aria-label={t('header')} value={header} readOnly className="min-h-40" />
            </ToolPane>
            <ToolPane title={t('payload')} actions={<CopyButton value={payload} />}>
              <TextArea aria-label={t('payload')} value={payload} readOnly className="min-h-40" />
            </ToolPane>
          </ToolPanes>

          {result.timeClaims.length > 0 && (
            <section aria-label={t('timeClaims')} className="flex flex-col gap-2">
              <span className="text-ink-muted font-mono text-xs font-medium">{t('timeClaims')}</span>
              <dl className="bg-paper-raised grid grid-cols-[auto_1fr] rounded-md text-sm">
                {result.timeClaims.map(({ claim, seconds }) => (
                  <div
                    key={claim}
                    className="animate-fade-in border-line col-span-2 grid grid-cols-subgrid border-t first:border-t-0"
                  >
                    <dt className="px-3 py-2 font-mono font-semibold">
                      {claim} <span className="text-ink-muted font-normal">· {t(`claims.${claim}`)}</span>
                    </dt>
                    <dd className="px-3 py-2 font-mono">
                      {dateFormat.format(new Date(seconds * 1000))} <span className="text-ink-muted">({seconds})</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      )}
    </div>
  );
}
