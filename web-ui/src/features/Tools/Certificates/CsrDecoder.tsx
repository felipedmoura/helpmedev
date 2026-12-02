import { useMemo, useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { Alert, Badge, Select, Text } from '_ui';

import { CertificateInput } from './CertificateInput';
import {
  AlgorithmText,
  Detail,
  DetailList,
  KeyView,
  NameView,
  NamesView,
  Section,
  SignatureOutcome,
  TagList,
} from './CertificateView';
import { readCsrs } from './decode';
import { csrEc } from './samples';
import { useDerived } from './useDerived';
import { verifyCsrSignature, weakKey, weakSignatureHash, type CsrInfo } from './x509';

export default function CsrDecoder() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [text, setText] = useState(initial ?? '');
  const [selected, setSelected] = useState(0);
  const read = useMemo(() => (text.trim() ? readCsrs(text) : null), [text]);
  const csr = read?.requests[selected] ?? read?.requests[0];

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <CertificateInput
        value={text}
        label={t('input')}
        placeholder={t('placeholder')}
        example={csrEc}
        onChange={(value) => {
          setText(value);
          setSelected(0);
        }}
      />

      {!read && <Text muted>{t('empty')}</Text>}
      {read?.error && <Alert tone="danger">{t(`error_${read.error}`)}</Alert>}
      {read && !read.error && (
        <>
          {read.sawPrivateKey && <Alert tone="warn">{t('ignoredPrivateKey')}</Alert>}
          {read.ignored > 0 && <Alert>{t('ignored', { count: read.ignored })}</Alert>}
          {read.requests.length > 1 && (
            <div className="max-w-xl">
              <Select
                aria-label={t('showing')}
                value={String(Math.min(selected, read.requests.length - 1))}
                onValueChange={(value) => {
                  setSelected(Number(value));
                }}
                options={read.requests.map((entry, index) => ({
                  value: String(index),
                  label: `${String(index + 1)}. ${entry.subject.text || t('showing')}`,
                }))}
              />
            </div>
          )}
          {csr && <CsrView csr={csr} />}
        </>
      )}
    </div>
  );
}

function CsrView({ csr }: { csr: CsrInfo }) {
  const { t } = useToolTranslation();
  const outcome = useDerived(csr, verifyCsrSignature);
  const bc = csr.basicConstraints;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {outcome === 'valid' && <Badge tone="ok">{t('csrSignatureValid')}</Badge>}
        {outcome === 'invalid' && <Badge tone="danger">{t('csrSignatureInvalid')}</Badge>}
        {outcome === 'unsupported' && <SignatureOutcome outcome="unsupported" />}
      </div>

      {csr.subjectAltNames.length === 0 && <Alert tone="warn">{t('csrNoNames')}</Alert>}
      {weakKey(csr.publicKey) && <Alert tone="danger">{t('csrWeakKey', { bits: csr.publicKey.bits ?? 0 })}</Alert>}
      {weakSignatureHash(csr.signatureAlgorithm) && (
        <Alert tone="danger">{t('csrWeakSignature', { algorithm: csr.signatureAlgorithm.name })}</Alert>
      )}

      <Section title={t('subject')}>
        <DetailList>
          <Detail label={t('subject')}>
            <NameView name={csr.subject} />
          </Detail>
          <Detail label={t('version')}>v{csr.version}</Detail>
        </DetailList>
      </Section>

      <Section title={t('requestedNames')}>
        <div className="bg-paper-raised rounded-md px-3 py-2 text-sm">
          <NamesView names={csr.subjectAltNames} />
        </div>
      </Section>

      <Section title={t('publicKey')}>
        <KeyView publicKey={csr.publicKey} />
      </Section>

      <Section title={t('signature')}>
        <DetailList>
          <Detail label={t('signatureAlgorithm')}>
            <AlgorithmText algorithm={csr.signatureAlgorithm} />
          </Detail>
        </DetailList>
      </Section>

      {(bc || csr.keyUsage.length > 0 || csr.extendedKeyUsage.length > 0) && (
        <Section title={t('requestedUsage')}>
          <DetailList>
            {bc && <Detail label={t('basicConstraints')}>{t(bc.ca ? 'isCa' : 'notCa')}</Detail>}
            <Detail label={t('keyUsage')}>
              <TagList values={csr.keyUsage} />
            </Detail>
            <Detail label={t('extendedKeyUsage')}>
              <TagList values={csr.extendedKeyUsage} />
            </Detail>
          </DetailList>
        </Section>
      )}
    </div>
  );
}
