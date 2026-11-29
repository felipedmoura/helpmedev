import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { dataUrlToBlob, qrPngDataUrl, qrSvg, svgDataUrl, type QrOptions } from '_features/Tools/Developer/qr';
import { downloadBlob, downloadText } from '_features/Tools/Kit/download';
import { OptionControls } from '_features/Tools/Kit/options';
import { asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Button, CopyButton, Output, Text } from '_ui';

import { buildPix } from './payments';

const fields: readonly OptionDef[] = [
  { kind: 'text', key: 'key', label: 'pixKey', default: '', placeholder: 'email, CPF/CNPJ, phone or random key' },
  { kind: 'text', key: 'name', label: 'receiverName', default: 'Maria Silva' },
  { kind: 'text', key: 'city', label: 'city', default: 'Sao Paulo' },
  { kind: 'decimal', key: 'amount', label: 'amountOptional', default: '', placeholder: '0,00' },
  { kind: 'text', key: 'txid', label: 'txid', default: '', placeholder: '***' },
  { kind: 'text', key: 'message', label: 'message', default: '' },
];

/** Banking apps read QR codes best with medium error correction and a quiet zone of 4 modules. */
const QR: QrOptions = { level: 'M', margin: 4, size: 512, dark: '#000000', light: '#ffffff' };

export function PixGenerator() {
  const { t } = useToolTranslation();
  const shared = useSharedState(fields);
  const [values, setValues] = useState(shared.values);
  const [qr, setQr] = useState({ code: '', svg: '' });

  const key = asString(values.key).trim();
  const result = key
    ? buildPix({
        key,
        name: asString(values.name),
        city: asString(values.city),
        amount: asString(values.amount),
        txid: asString(values.txid),
        message: asString(values.message),
      })
    : null;
  const code = result?.ok ? result.code : '';
  const svg = qr.code === code ? qr.svg : '';

  useEffect(() => {
    let cancelled = false;

    if (!code) {
      return;
    }

    void qrSvg(code, QR).then((markup) => {
      if (!cancelled) {
        setQr({ code, svg: markup });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [code]);

  const downloadPng = async () => {
    downloadBlob('pix-qrcode.png', dataUrlToBlob(await qrPngDataUrl(code, QR)));
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={fields} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={fields} values={values} />
        </div>
      </ToolToolbar>

      {result === null && <Text muted>{t('fillValues')}</Text>}
      {result && !result.ok && <Alert tone="danger">{t(`error_${result.error}`)}</Alert>}

      {code && (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
          <ToolPane title={t('brCode')} actions={<CopyButton value={code} />}>
            <Output aria-label={t('brCode')} className="break-all">
              {code}
            </Output>
            <Text muted className="text-xs">
              {t('staticNote')}
            </Text>
          </ToolPane>

          <ToolPane
            title={t('qrCode')}
            actions={
              <>
                <Button
                  size="sm"
                  disabled={!svg}
                  onClick={() => {
                    downloadText('pix-qrcode.svg', svg, 'image/svg+xml');
                  }}
                >
                  <Download aria-hidden className="size-3.5" />
                  SVG
                </Button>
                <Button size="sm" disabled={!svg} onClick={() => void downloadPng()}>
                  <Download aria-hidden className="size-3.5" />
                  PNG
                </Button>
              </>
            }
          >
            {svg && (
              <img
                src={svgDataUrl(svg)}
                alt={t('qrAlt')}
                width={224}
                height={224}
                className="mx-auto rounded-md bg-white p-1"
              />
            )}
            <Text muted className="max-w-56 text-xs">
              {t('qrHint')}
            </Text>
          </ToolPane>
        </div>
      )}
    </div>
  );
}
