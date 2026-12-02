import { useMemo, useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { Alert, Select, Text } from '_ui';

import { CertificateInput } from './CertificateInput';
import { CertificateView } from './CertificateView';
import { readCertificates } from './decode';
import { leafEc } from './samples';

export default function CertificateDecoder() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [text, setText] = useState(initial ?? '');
  const [selected, setSelected] = useState(0);
  const [now] = useState(() => new Date());
  const read = useMemo(() => (text.trim() ? readCertificates(text) : null), [text]);
  const certificate = read?.certificates[selected] ?? read?.certificates[0];

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <CertificateInput
        value={text}
        label={t('input')}
        placeholder={t('placeholder')}
        example={leafEc}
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
          {read.certificates.length > 1 && (
            <div className="max-w-xl">
              <Select
                aria-label={t('showing')}
                value={String(Math.min(selected, read.certificates.length - 1))}
                onValueChange={(value) => {
                  setSelected(Number(value));
                }}
                options={read.certificates.map((entry, index) => ({
                  value: String(index),
                  label: `${String(index + 1)}. ${entry.subject.text || entry.subject.attributes.at(0)?.value || t('showing')}`,
                }))}
              />
            </div>
          )}
          {certificate && <CertificateView certificate={certificate} now={now} />}
        </>
      )}
    </div>
  );
}
