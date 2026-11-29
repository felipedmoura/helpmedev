import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Text, TextArea } from '_ui';

import { decodeLayers, MAX_LAYERS, type Decoded } from './decode';

/** Base64 of gzip of a small JSON document: shows three layers at once. */
const SAMPLE =
  'H4sIAAAAAAAAAwXBOwqAMBBAwbu8ekux2KuIRcTFX3RDEgUV7+7MS3WPKLPFtNtoF0IMt+WCdgyhWNsgTM+SENbiB73gG1rzad8P/N7cq0AAAAA=';

export function MagicDecode() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? SAMPLE);
  const [result, setResult] = useState<{ input: string; decoded: Decoded } | null>(null);
  const decoded = result?.input === input ? result.decoded : null;

  useEffect(() => {
    let cancelled = false;

    void decodeLayers(input).then((value) => {
      if (!cancelled) {
        setResult({ input, decoded: value });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [input]);

  return (
    <div className="flex flex-col gap-5">
      <ToolPane
        title={t('input')}
        actions={
          <>
            <HistoryMenu value={input} onRestore={setInput} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput('');
              }}
            >
              {t('clear')}
            </Button>
          </>
        }
      >
        <TextArea
          aria-label={t('input')}
          value={input}
          onFileText={setInput}
          className="min-h-32"
          placeholder={t('placeholder')}
          onChange={(event) => {
            setInput(event.target.value);
          }}
        />
      </ToolPane>

      {decoded && input.trim() !== '' && (
        <section aria-label={t('layers')} className="flex flex-col gap-4">
          {decoded.layers.length === 0 ? (
            <Text muted>{t('nothing')}</Text>
          ) : (
            <ol aria-label={t('layers')} className="flex flex-wrap items-center gap-2">
              {decoded.layers.map((layer, index) => (
                <li key={`${String(index)}-${layer.kind}`} className="flex items-center gap-2">
                  {index > 0 && <ArrowRight aria-hidden className="text-ink-subtle size-3.5" />}
                  <Badge tone={index === decoded.layers.length - 1 ? 'ok' : 'accent'}>{t(`kind_${layer.kind}`)}</Badge>
                </li>
              ))}
            </ol>
          )}

          {decoded.layers.length >= MAX_LAYERS && <Alert tone="warn">{t('maxLayers', { count: MAX_LAYERS })}</Alert>}
          {decoded.binary && <Alert tone="warn">{t('binary')}</Alert>}

          {decoded.layers.length > 0 && (
            <ToolPane
              title={t('result')}
              actions={
                <>
                  {!decoded.binary && <SendTo text={decoded.final} />}
                  <CopyButton value={decoded.final} />
                </>
              }
            >
              <TextArea aria-label={t('result')} value={decoded.final} readOnly className="min-h-40" />
            </ToolPane>
          )}

          {decoded.layers.length > 1 && (
            <details className="text-sm">
              <summary className="text-ink-muted hover:text-ink cursor-pointer font-mono text-xs">{t('steps')}</summary>
              <ol className="mt-3 flex flex-col gap-3">
                {decoded.layers.map((layer, index) => (
                  <li key={`${String(index)}-step`} className="flex flex-col gap-1">
                    <span className="font-mono text-xs font-semibold">
                      {String(index + 1)}. {t(`kind_${layer.kind}`)}
                    </span>
                    <pre className="bg-paper-sunken max-h-40 overflow-auto rounded-sm p-2 font-mono text-xs break-all whitespace-pre-wrap">
                      {layer.output.slice(0, 2000)}
                    </pre>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
