import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

import { OptionControls } from '_features/Tools/Kit/options';
import { asNumber, asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, Field, Input, Output, Text } from '_ui';

import { qrSvg, svgDataUrl } from './qr';
import { base32Decode, otpauthUri, randomSecret, totp, type TotpAlgorithm } from './totp';

const options: readonly OptionDef[] = [
  {
    kind: 'select',
    key: 'algorithm',
    label: 'algorithm',
    default: 'SHA-1',
    choices: [
      { value: 'SHA-1', text: 'SHA-1' },
      { value: 'SHA-256', text: 'SHA-256' },
      { value: 'SHA-512', text: 'SHA-512' },
    ],
  },
  {
    kind: 'select',
    key: 'digits',
    label: 'digits',
    default: '6',
    choices: [
      { value: '6', text: '6' },
      { value: '7', text: '7' },
      { value: '8', text: '8' },
    ],
  },
  { kind: 'number', key: 'period', label: 'period', default: 30, min: 10, max: 120 },
  { kind: 'text', key: 'issuer', label: 'issuer', default: 'HelpMeDev' },
  { kind: 'text', key: 'account', label: 'account', default: 'user@example.com' },
];

const initialValues = Object.fromEntries(options.map((option) => [option.key, option.default]));

export function TotpGenerator() {
  const { t } = useToolTranslation();
  const [values, setValues] = useState(initialValues);
  const [secret, setSecret] = useState(() => randomSecret());
  const [now, setNow] = useState(() => Date.now());
  const [computed, setComputed] = useState({ key: '', previous: '', current: '', next: '' });
  const [qrState, setQrState] = useState({ uri: '', src: '' });
  const algorithm = asString(values.algorithm) as TotpAlgorithm;
  const digits = Number(asString(values.digits));
  const period = asNumber(values.period);
  const bytes = base32Decode(secret);
  const step = Math.floor(now / 1000 / period);
  const remaining = period - (Math.floor(now / 1000) % period);
  const uri = bytes
    ? otpauthUri({
        secret,
        issuer: asString(values.issuer),
        account: asString(values.account),
        algorithm,
        digits,
        period,
      })
    : '';

  const codeKey = `${secret}|${String(step)}|${String(period)}|${String(digits)}|${algorithm}`;
  const codes = computed.key === codeKey ? computed : { previous: '', current: '', next: '' };
  const qr = qrState.uri === uri ? qrState.src : '';

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!bytes) {
      return;
    }

    const at = step * period * 1000;

    void Promise.all(
      [-1, 0, 1].map((offset) => totp(bytes as Uint8Array<ArrayBuffer>, at, period, digits, algorithm, offset)),
    ).then(([previous = '', current = '', next = '']) => {
      if (!cancelled) {
        setComputed({ key: codeKey, previous, current, next });
      }
    });

    return () => {
      cancelled = true;
    };
    // `bytes` is derived from `secret`; depending on the string keeps the effect stable between renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeKey]);

  useEffect(() => {
    let cancelled = false;

    if (!uri) {
      return;
    }

    void qrSvg(uri, { level: 'M', margin: 2, size: 200, dark: '#000000', light: '#ffffff' }).then((svg) => {
      if (!cancelled) {
        setQrState({ uri, src: svgDataUrl(svg) });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [uri]);

  return (
    <div className="flex flex-col gap-5">
      <Alert tone="info">{t('privacy')}</Alert>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <Field label={t('secret')} hint={t('secretHint')}>
            {(props) => (
              <Input
                {...props}
                value={secret}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!bytes ? true : undefined}
                onChange={(event) => {
                  setSecret(event.target.value);
                }}
              />
            )}
          </Field>
        </div>
        <Button
          onClick={() => {
            setSecret(randomSecret());
          }}
        >
          <RefreshCw aria-hidden className="size-4" />
          {t('newSecret')}
        </Button>
      </div>

      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
      </ToolToolbar>

      {!bytes && <Alert tone="danger">{t('invalidSecret')}</Alert>}

      {bytes && (
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <ToolPane title={t('code')} actions={<CopyButton value={codes.current} />}>
            <div className="flex items-center gap-4">
              <Output aria-label={t('code')} className="flex-1 text-3xl tracking-[0.3em]">
                {codes.current}
              </Output>
              <span className="text-ink-muted font-mono text-sm" aria-live="off">
                {t('expiresIn', { seconds: remaining })}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t('expiresInLabel')}
              aria-valuemin={0}
              aria-valuemax={period}
              aria-valuenow={remaining}
              className="bg-paper-sunken h-1.5 overflow-hidden rounded-full"
            >
              <div
                className="bg-accent h-full transition-[width] duration-1000 ease-linear"
                style={{ width: `${String((remaining / period) * 100)}%` }}
              />
            </div>
            <Text muted className="font-mono text-xs">
              {t('previous')}: {codes.previous} · {t('next')}: {codes.next}
            </Text>
          </ToolPane>

          {qr && (
            <ToolPane title={t('qr')}>
              <img
                src={qr}
                alt={t('qrAlt')}
                width={160}
                height={160}
                className="border-line rounded-sm border bg-white"
              />
            </ToolPane>
          )}
        </div>
      )}

      {uri && (
        <ToolPane title={t('uri')} actions={<CopyButton value={uri} />}>
          <Output aria-label={t('uri')}>{uri}</Output>
        </ToolPane>
      )}
    </div>
  );
}
