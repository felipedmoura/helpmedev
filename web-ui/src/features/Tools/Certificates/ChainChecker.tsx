import { useMemo, useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { Alert, Badge, type BadgeTone, Field, Input, Text } from '_ui';

import { analyzeChain, type ChainIssue, type ChainReport } from './chain';
import { CertificateInput } from './CertificateInput';
import { NameView, ValidityBadge } from './CertificateView';
import { readCertificates } from './decode';
import { intermediate, leafEc, root } from './samples';
import { useDerived } from './useDerived';
import { useDateFormat } from './view';
import { commonName, validityAt, type CertificateInfo } from './x509';

const EXAMPLE = `${leafEc}${intermediate}${root}`;

interface Request {
  certificates: CertificateInfo[];
  hostname: string;
  now: Date;
}

function compute(request: Request): Promise<ChainReport> {
  return analyzeChain(request.certificates, { now: request.now, hostname: request.hostname });
}

const issueTone = { danger: 'danger', warn: 'warn', info: 'info' } as const;
const signatureTone: Record<string, BadgeTone> = { valid: 'ok', invalid: 'danger', unsupported: 'muted' };

export default function ChainChecker() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [text, setText] = useState(initial ?? '');
  const [hostname, setHostname] = useState('');
  const [now] = useState(() => new Date());
  const read = useMemo(() => (text.trim() ? readCertificates(text) : null), [text]);
  const request = useMemo(
    () => (read && !read.error ? { certificates: read.certificates, hostname: hostname.trim(), now } : null),
    [read, hostname, now],
  );
  const report = useDerived(request, compute);

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <CertificateInput
        value={text}
        label={t('input')}
        placeholder={t('placeholder')}
        example={EXAMPLE}
        append
        className="min-h-64"
        onChange={setText}
      />

      <div className="max-w-md">
        <Field label={t('hostname')}>
          {(props) => (
            <Input
              {...props}
              value={hostname}
              placeholder={t('hostnamePlaceholder')}
              autoComplete="off"
              autoCapitalize="off"
              onChange={(event) => {
                setHostname(event.target.value);
              }}
            />
          )}
        </Field>
      </div>

      {!read && <Text muted>{t('empty')}</Text>}
      {read?.error && <Alert tone="danger">{t(`error_${read.error}`)}</Alert>}
      {read && !read.error && (
        <>
          {read.sawPrivateKey && <Alert tone="warn">{t('ignoredPrivateKey')}</Alert>}
          {read.ignored > 0 && <Alert>{t('ignored', { count: read.ignored })}</Alert>}
          {report && request && <Report request={request} report={report} />}
        </>
      )}
    </div>
  );
}

function role(certificate: CertificateInfo): 'leaf' | 'intermediate' | 'root' {
  if (certificate.basicConstraints?.ca !== true) {
    return 'leaf';
  }

  return certificate.selfIssued ? 'root' : 'intermediate';
}

function Report({ request, report }: { request: Request; report: ChainReport }) {
  const { t } = useToolTranslation();
  const dateFormat = useDateFormat();
  const hasProblems = report.issues.some((issue) => issue.severity !== 'info');
  const summary = report.complete ? 'chainComplete' : hasProblems ? 'chainProblems' : 'chainIncomplete';

  return (
    <div className="flex flex-col gap-5">
      <Alert
        tone={report.issues.some((issue) => issue.severity === 'danger') ? 'danger' : report.complete ? 'info' : 'warn'}
      >
        {t(summary)}
      </Alert>

      <ol className="flex flex-col gap-3">
        {request.certificates.map((certificate, index) => {
          const link = report.links[index];
          const validity = validityAt(certificate.notBefore, certificate.notAfter, request.now);
          const issuerNumber = link?.issuerIndex === null || link === undefined ? null : link.issuerIndex + 1;

          return (
            <li
              key={`${certificate.serialHex}-${String(index)}`}
              className="bg-paper-raised flex flex-col gap-2 rounded-md p-3 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{t('certificateNumber', { n: index + 1 })}</Badge>
                <Badge tone="muted">{t(`role_${role(certificate)}`)}</Badge>
                <ValidityBadge validity={validity} />
                {link?.signature && (
                  <Badge tone={signatureTone[link.signature] ?? 'muted'}>
                    {t(
                      `sig${link.signature === 'valid' ? 'Valid' : link.signature === 'invalid' ? 'Invalid' : 'Unsupported'}`,
                    )}
                  </Badge>
                )}
              </div>
              <div className="font-mono font-semibold break-all">
                {commonName(certificate.subject) ?? certificate.subject.text}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <div className="text-ink-muted font-mono text-xs">{t('subject')}</div>
                  <NameView name={certificate.subject} />
                </div>
                <div>
                  <div className="text-ink-muted font-mono text-xs">{t('issuer')}</div>
                  <NameView name={certificate.issuer} />
                </div>
              </div>
              <div className="text-ink-muted font-mono text-xs">
                {dateFormat.format(certificate.notBefore)} → {dateFormat.format(certificate.notAfter)}
              </div>
              <div className="text-ink-muted font-mono text-xs">
                {issuerNumber === null
                  ? t('issuerMissing')
                  : issuerNumber === index + 1
                    ? t('signedBySelf')
                    : t('signedBy', { issuer: issuerNumber })}
              </div>
            </li>
          );
        })}
      </ol>

      {report.issues.length > 0 ? (
        <section className="flex flex-col gap-2" aria-label={t('issues')}>
          <h3 className="text-ink-muted font-mono text-xs font-medium">{t('issues')}</h3>
          {report.issues.map((issue) => (
            <Alert key={issueKey(issue)} tone={issueTone[issue.severity]}>
              {t(`issue_${issue.id}`, {
                n: (issue.index ?? 0) + 1,
                issuer: (issue.issuer ?? 0) + 1,
                hostname: request.hostname,
              })}
            </Alert>
          ))}
        </section>
      ) : (
        <Alert>{t('chainOk')}</Alert>
      )}
    </div>
  );
}

function issueKey(issue: ChainIssue): string {
  return `${issue.id}-${String(issue.index ?? '')}-${String(issue.issuer ?? '')}`;
}
