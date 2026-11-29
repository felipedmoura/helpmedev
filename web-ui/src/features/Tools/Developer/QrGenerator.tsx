import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { downloadBlob, downloadText } from '_features/Tools/Kit/download';
import { OptionControls } from '_features/Tools/Kit/options';
import { asNumber, asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Button, Text, TextArea } from '_ui';

import { dataUrlToBlob, isHexColor, qrPngDataUrl, qrSvg, svgDataUrl, type QrLevel } from './qr';

const options: readonly OptionDef[] = [
  {
    kind: 'select',
    key: 'level',
    label: 'level',
    default: 'M',
    choices: [
      { value: 'L', text: 'L · 7%' },
      { value: 'M', text: 'M · 15%' },
      { value: 'Q', text: 'Q · 25%' },
      { value: 'H', text: 'H · 30%' },
    ],
  },
  { kind: 'number', key: 'size', label: 'size', default: 320, min: 64, max: 2048 },
  { kind: 'number', key: 'margin', label: 'margin', default: 2, min: 0, max: 16 },
  { kind: 'text', key: 'dark', label: 'dark', default: '#000000' },
  { kind: 'text', key: 'light', label: 'light', default: '#ffffff' },
];

export function QrGenerator() {
  const { t } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState(shared.values);
  const [text, setText] = useState(shared.input ?? 'https://helpmedev.dev');
  const [result, setResult] = useState<{ key: string; svg: string; failed: boolean }>({
    key: '',
    svg: '',
    failed: false,
  });
  const dark = asString(values.dark);
  const light = asString(values.light);
  const level = asString(values.level) as QrLevel;
  const size = asNumber(values.size);
  const margin = asNumber(values.margin);
  const colorsValid = isHexColor(dark) && isHexColor(light);
  const key = JSON.stringify([text, level, margin, size, dark, light]);
  const current = result.key === key ? result : { key, svg: '', failed: false };
  const svg = text && colorsValid ? current.svg : '';
  const error = text && !colorsValid ? t('invalidColor') : current.failed ? t('tooLong') : undefined;

  useEffect(() => {
    let cancelled = false;

    if (!text || !colorsValid) {
      return;
    }

    qrSvg(text, { level, margin, size, dark, light }).then(
      (markup) => {
        if (!cancelled) {
          setResult({ key, svg: markup, failed: false });
        }
      },
      () => {
        if (!cancelled) {
          setResult({ key, svg: '', failed: true });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [key, text, level, margin, size, dark, light, colorsValid]);

  const downloadPng = async () => {
    downloadBlob('qrcode.png', dataUrlToBlob(await qrPngDataUrl(text, { level, margin, size, dark, light })));
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <OptionControls options={options} values={values} onChange={setValues} t={t} />
        <div className="ml-auto flex items-center gap-2">
          <ShareLink options={options} values={values} input={text} />
        </div>
      </ToolToolbar>

      <ToolPanes>
        <ToolPane title={t('content')}>
          <TextArea
            aria-label={t('content')}
            value={text}
            onFileText={setText}
            className="min-h-56"
            placeholder={t('placeholder')}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane
          title={t('preview')}
          actions={
            <>
              <Button
                size="sm"
                disabled={!svg}
                onClick={() => {
                  downloadText('qrcode.svg', svg, 'image/svg+xml');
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
          {error && <Alert tone="danger">{error}</Alert>}
          {svg ? (
            <img
              src={svgDataUrl(svg)}
              alt={t('alt')}
              className="border-line mx-auto h-auto max-w-full rounded-sm border bg-white"
              width={size}
              height={size}
            />
          ) : (
            !error && <Text muted>{t('empty')}</Text>
          )}
        </ToolPane>
      </ToolPanes>
    </div>
  );
}
