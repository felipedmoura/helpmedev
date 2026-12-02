import { useState, type ReactNode } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { Alert, Badge, type BadgeTone, CopyButton } from '_ui';

import { describeOid, oidName } from './oids';
import { toColonHex } from './pem';
import {
  assessCertificate,
  fingerprint,
  validityAt,
  type CertificateInfo,
  type DistinguishedName,
  type Finding,
  type GeneralName,
  type PublicKeyInfo,
  type SignatureAlgorithm,
  type Validity,
  type VerifyOutcome,
} from './x509';
import { useDerived } from './useDerived';
import { useDateFormat, validityText } from './view';

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="bg-paper-raised flex flex-col rounded-md text-sm">{children}</dl>;
}

export function Detail({ label, children, copy }: { label: ReactNode; children: ReactNode; copy?: string }) {
  return (
    <div className="border-line grid gap-1 border-t px-3 py-2 first:border-t-0 sm:grid-cols-[13rem_1fr] sm:gap-3">
      <dt className="text-ink-muted font-mono text-xs leading-5 font-medium">{label}</dt>
      <dd className="flex min-w-0 items-start justify-between gap-2 font-mono break-words">
        <div className="min-w-0 break-all">{children}</div>
        {copy && <CopyButton value={copy} />}
      </dd>
    </div>
  );
}

export function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-ink-muted font-mono text-xs font-medium">{title}</h3>
      {children}
    </section>
  );
}

const severityTone = { danger: 'danger', warn: 'warn', info: 'info' } as const;

export function Findings({ findings }: { findings: readonly Finding[] }) {
  const { t } = useToolTranslation();

  if (findings.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {findings.map((finding) => (
        <Alert key={finding.id} tone={severityTone[finding.severity]}>
          {t(`finding_${finding.id}`, {
            ...finding.values,
            count: typeof finding.values?.days === 'number' ? finding.values.days : undefined,
          })}
        </Alert>
      ))}
    </div>
  );
}

export function NameView({ name }: { name: DistinguishedName }) {
  if (name.attributes.length === 0) {
    return <span className="text-ink-subtle">—</span>;
  }

  return (
    <ul className="flex flex-col gap-0.5">
      {name.attributes.map((attribute, index) => (
        <li key={`${attribute.oid}-${String(index)}`}>
          <span className="text-ink-muted">{attribute.shortName}</span> = {attribute.value}
        </li>
      ))}
    </ul>
  );
}

const validityTone: Record<Validity['state'], BadgeTone> = { valid: 'ok', expired: 'danger', notYetValid: 'warn' };

export function ValidityBadge({ validity }: { validity: Validity }) {
  const { t } = useToolTranslation();

  return (
    <Badge tone={validityTone[validity.state]}>
      {t(`status_${validity.state}`)} · {validityText(validity, t)}
    </Badge>
  );
}

export function KeyView({ publicKey }: { publicKey: PublicKeyInfo }) {
  const { t } = useToolTranslation();

  return (
    <DetailList>
      <Detail label={t('algorithm')}>{publicKey.algorithm}</Detail>
      {publicKey.bits !== null && <Detail label={t('keySize')}>{t('keyBits', { bits: publicKey.bits })}</Detail>}
      {publicKey.curve && <Detail label={t('curve')}>{publicKey.curve}</Detail>}
      {publicKey.exponent && <Detail label={t('exponent')}>{publicKey.exponent}</Detail>}
    </DetailList>
  );
}

export function SignatureOutcome({ outcome }: { outcome: VerifyOutcome | null }) {
  const { t } = useToolTranslation();

  if (!outcome) {
    return null;
  }

  const view = {
    valid: { tone: 'ok', key: 'signatureValid' },
    invalid: { tone: 'danger', key: 'signatureInvalid' },
    unsupported: { tone: 'muted', key: 'signatureUnsupported' },
  } as const;

  return <Badge tone={view[outcome].tone}>{t(view[outcome].key)}</Badge>;
}

export function AlgorithmText({ algorithm }: { algorithm: SignatureAlgorithm }) {
  return (
    <>
      {algorithm.name} <span className="text-ink-subtle">({algorithm.oid})</span>
    </>
  );
}

export function NamesView({ names }: { names: readonly GeneralName[] }) {
  const { t } = useToolTranslation();

  if (names.length === 0) {
    return <span className="text-ink-subtle">{t('noNames')}</span>;
  }

  return (
    <ul className="flex flex-col gap-1">
      {names.map((name, index) => (
        <li key={`${name.type}-${name.value}-${String(index)}`} className="flex flex-wrap items-baseline gap-2">
          <Badge tone="muted">{t(`sanType_${name.type}`)}</Badge>
          <span className="break-all">{name.value}</span>
          {name.oid && <span className="text-ink-subtle text-xs">{oidName(name.oid) ?? name.oid}</span>}
        </li>
      ))}
    </ul>
  );
}

export function TagList({ values, mono = true }: { values: readonly string[]; mono?: boolean }) {
  const { t } = useToolTranslation();

  if (values.length === 0) {
    return <span className="text-ink-subtle">{t('none')}</span>;
  }

  return (
    <ul className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <li key={value}>
          <Badge tone="neutral" className={mono ? undefined : 'font-sans'}>
            {oidName(value) ?? value}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

async function computeFingerprints(certificate: CertificateInfo) {
  const [sha256, sha1] = await Promise.all([
    fingerprint(certificate.der, 'SHA-256'),
    fingerprint(certificate.der, 'SHA-1'),
  ]);

  return { sha256, sha1 };
}

export function CertificateView({ certificate, now }: { certificate: CertificateInfo; now: Date }) {
  const { t } = useToolTranslation();
  const dateFormat = useDateFormat();
  const fingerprints = useDerived(certificate, computeFingerprints);
  const validity = validityAt(certificate.notBefore, certificate.notAfter, now);
  const findings = assessCertificate(certificate, now);
  const [showExtensions, setShowExtensions] = useState(false);
  const bc = certificate.basicConstraints;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <ValidityBadge validity={validity} />
        {certificate.selfIssued && <Badge tone="muted">{t('selfIssued')}</Badge>}
      </div>

      <Findings findings={findings} />

      <Section title={t('summary')}>
        <DetailList>
          <Detail label={t('subject')}>
            <NameView name={certificate.subject} />
          </Detail>
          <Detail label={t('issuer')}>
            <NameView name={certificate.issuer} />
          </Detail>
          <Detail label={t('serialNumber')} copy={certificate.serialHex}>
            {certificate.serialHex}
          </Detail>
          <Detail label={t('version')}>v{certificate.version}</Detail>
          <Detail label={t('notBefore')}>{dateFormat.format(certificate.notBefore)}</Detail>
          <Detail label={t('notAfter')}>
            {dateFormat.format(certificate.notAfter)}{' '}
            <span className="text-ink-subtle text-xs">({t('lifetime', { count: validity.lifetimeDays })})</span>
          </Detail>
        </DetailList>
      </Section>

      <Section title={t('names')}>
        <div className="bg-paper-raised rounded-md px-3 py-2 text-sm">
          <NamesView names={certificate.subjectAltNames} />
        </div>
      </Section>

      <Section title={t('publicKey')}>
        <KeyView publicKey={certificate.publicKey} />
      </Section>

      <Section title={t('signature')}>
        <DetailList>
          <Detail label={t('signatureAlgorithm')}>
            <AlgorithmText algorithm={certificate.signatureAlgorithm} />
          </Detail>
        </DetailList>
      </Section>

      <Section title={t('usage')}>
        <DetailList>
          <Detail label={t('basicConstraints')}>
            {bc ? (
              <>
                {t(bc.ca ? 'isCa' : 'notCa')}
                {bc.pathLength !== null && (
                  <span className="text-ink-subtle"> · {t('pathLength', { count: bc.pathLength })}</span>
                )}
              </>
            ) : (
              <span className="text-ink-subtle">{t('none')}</span>
            )}
          </Detail>
          <Detail label={t('keyUsage')}>
            <TagList values={certificate.keyUsage} />
          </Detail>
          <Detail label={t('extendedKeyUsage')}>
            <TagList values={certificate.extendedKeyUsage} />
          </Detail>
        </DetailList>
      </Section>

      {(certificate.subjectKeyId ?? certificate.authorityKeyId) && (
        <Section title={t('identifiers')}>
          <DetailList>
            {certificate.subjectKeyId && <Detail label={t('subjectKeyId')}>{certificate.subjectKeyId}</Detail>}
            {certificate.authorityKeyId && <Detail label={t('authorityKeyId')}>{certificate.authorityKeyId}</Detail>}
          </DetailList>
        </Section>
      )}

      {(certificate.access.length > 0 || certificate.crlUrls.length > 0) && (
        <Section title={t('access')}>
          <DetailList>
            {certificate.access.map((entry) => (
              <Detail
                key={`${entry.method}-${entry.uri}`}
                label={t(entry.method === 'other' ? 'caIssuers' : entry.method)}
              >
                {entry.uri}
              </Detail>
            ))}
            {certificate.crlUrls.map((url) => (
              <Detail key={url} label={t('crl')}>
                {url}
              </Detail>
            ))}
          </DetailList>
        </Section>
      )}

      {certificate.policies.length > 0 && (
        <Section title={t('policies')}>
          <DetailList>
            {certificate.policies.map((policy) => (
              <Detail key={policy.oid} label={policy.name ?? policy.oid}>
                {policy.name ? policy.oid : null}
                {policy.cps.map((cps) => (
                  <div key={cps}>{cps}</div>
                ))}
              </Detail>
            ))}
          </DetailList>
        </Section>
      )}

      {certificate.sctCount > 0 && (
        <Section title={t('transparency')}>
          <div className="bg-paper-raised rounded-md px-3 py-2 font-mono text-sm">{certificate.sctCount}</div>
        </Section>
      )}

      <Section title={t('fingerprints')}>
        <DetailList>
          <Detail label="SHA-256" copy={fingerprints?.sha256}>
            {fingerprints?.sha256 ?? '…'}
          </Detail>
          <Detail label="SHA-1" copy={fingerprints?.sha1}>
            {fingerprints?.sha1 ?? '…'}
          </Detail>
        </DetailList>
      </Section>

      <Section title={`${t('extensions')} (${String(certificate.extensions.length)})`}>
        <button
          type="button"
          aria-expanded={showExtensions}
          className="text-accent-ink w-fit cursor-pointer font-mono text-xs underline-offset-2 hover:underline"
          onClick={() => {
            setShowExtensions((value) => !value);
          }}
        >
          {showExtensions ? '−' : '+'} {t('extensions')}
        </button>
        {showExtensions && (
          <DetailList>
            {certificate.extensions.map((extension, index) => (
              <Detail key={`${extension.oid}-${String(index)}`} label={describeOid(extension.oid)}>
                {extension.critical && <Badge tone="warn">{t('critical')}</Badge>}{' '}
                <span className="text-ink-muted text-xs">
                  {toColonHex(extension.value.subarray(0, 96))}
                  {extension.value.length > 96 ? '…' : ''}
                </span>
              </Detail>
            ))}
          </DetailList>
        )}
      </Section>
    </div>
  );
}
