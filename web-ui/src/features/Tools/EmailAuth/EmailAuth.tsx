import { useState, type SyntheticEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useDnsLookup } from '_api/hooks/dns';
import { DnsRecordType } from '_enums/Dns/DnsRecordType';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, Field, Input, Spinner, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import {
  analyzeDkim,
  analyzeDmarc,
  analyzeSpf,
  commonSelectors,
  isSelector,
  normalizeDomain,
  type Analysis,
  type Level,
} from './emailAuth';

interface Report {
  domain: string;
  spf: Analysis;
  dmarc: Analysis;
  dkim: { selector: string; analysis: Analysis }[];
}

const HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
const tone: Record<Level, 'ok' | 'neutral' | 'warn' | 'danger'> = {
  ok: 'ok',
  info: 'neutral',
  warn: 'warn',
  fail: 'danger',
};

export default function EmailAuth() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const lookup = useDnsLookup();
  const [domain, setDomain] = useState('');
  const [selector, setSelector] = useState('');
  const [error, setError] = useState<string>();
  const [report, setReport] = useState<Report>();

  const txt = async (hostname: string): Promise<string[]> => {
    const result = await lookup.mutateAsync({ hostname, types: [DnsRecordType.TXT] });

    return result.results.flatMap((entry) => entry.records.map((record) => record.value));
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const host = normalizeDomain(domain);
    const chosen = selector.trim().toLowerCase();

    if (!HOSTNAME.test(host)) {
      setError(t('invalidDomain'));

      return;
    }
    if (chosen && !isSelector(chosen)) {
      setError(t('invalidSelector'));

      return;
    }

    setError(undefined);

    try {
      const spf = analyzeSpf(await txt(host));
      const dmarc = analyzeDmarc(await txt(`_dmarc.${host}`));
      const dkim: Report['dkim'] = [];

      for (const name of chosen ? [chosen] : commonSelectors) {
        const analysis = analyzeDkim(await txt(`${name}._domainkey.${host}`));

        if (analysis.record || chosen) {
          dkim.push({ selector: name, analysis });
        }
      }

      setReport({ domain: host, spf, dmarc, dkim });
    } catch (failure) {
      setReport(undefined);
      setError(describeApiError(failure, tc));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('domain')}>
              {(props) => (
                <Input
                  {...props}
                  value={domain}
                  placeholder={t('domainPlaceholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  onChange={(event) => {
                    setDomain(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="min-w-48 flex-1">
            <Field label={t('selector')} hint={t('selectorHint')}>
              {(props) => (
                <Input
                  {...props}
                  value={selector}
                  autoComplete="off"
                  autoCapitalize="off"
                  onChange={(event) => {
                    setSelector(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={lookup.isPending} className="mt-[22px]">
            {lookup.isPending ? <Spinner label={t('checking')} /> : <ShieldCheck aria-hidden className="size-4" />}
            {lookup.isPending ? t('checking') : t('check')}
          </Button>
        </ToolToolbar>
      </form>

      {error && <Alert tone="danger">{error}</Alert>}
      {!report && !error && <Text muted>{t('empty')}</Text>}

      {report && (
        <div className="flex flex-col gap-4">
          <Section title={t('spf')} analysis={report.spf} />
          <Section title={t('dmarc')} analysis={report.dmarc} />
          {report.dkim.length === 0 ? (
            <Section title={t('dkim')} analysis={{ findings: [] }} empty={t('noSelectors')} />
          ) : (
            report.dkim.map(({ selector: name, analysis }) => (
              <Section key={name} title={`${t('dkim')} · ${name}`} analysis={analysis} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, analysis, empty }: { title: string; analysis: Analysis; empty?: string }) {
  const { t } = useToolTranslation();

  return (
    <section aria-label={title} className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <h3 className="font-mono text-sm font-semibold">{title}</h3>
      {analysis.record ? (
        <p className="bg-paper-sunken rounded-sm px-3 py-2 font-mono text-xs break-all" aria-label={t('record')}>
          {analysis.record}
        </p>
      ) : (
        <Text muted>{empty ?? t('noRecord')}</Text>
      )}
      <ul className="flex flex-col gap-1.5">
        {analysis.findings.map((finding) => (
          <li key={finding.code} className="flex items-start gap-2 text-sm">
            <Badge tone={tone[finding.level]}>{finding.level}</Badge>
            <span>{t(`finding_${finding.code}`, finding.params ?? {})}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
