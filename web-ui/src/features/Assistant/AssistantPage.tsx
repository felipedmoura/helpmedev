import { useEffect, useMemo, useState } from 'react';
import { OctagonX, ShieldCheck, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { AiKeyPanel, ModelSelect, SendsToAnthropicBadge } from '_features/Ai/AiKeyPanel';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { Container } from '_layout/page';
import { useAgentSettings } from '_state/useAgentSettings';
import { useAiSettings } from '_state/useAiKey';
import { formatUsd, pricingAsOf } from '_utils/llm/pricing';
import { Alert, Badge, Button, Checkbox, Eyebrow, Field, Heading, Input, SegmentedControl, Text, TextArea } from '_ui';

import { isTaskKind, prepareInput, taskKinds, type PreparedInput, type TaskKind } from './guardrails';
import { useAssistant, type DisplayItem } from './useAssistant';

const MAX_MATERIAL = 60_000;

/** Replaces the placeholders the person masked with their original values, only on screen, only on request. */
function unmask(text: string, mapping: readonly [string, string][]): string {
  return mapping.reduce((result, [placeholder, original]) => result.split(placeholder).join(original), text);
}

function CallRow({ item, show }: { item: Extract<DisplayItem, { kind: 'call' }>; show: (text: string) => string }) {
  const { t } = useTranslation();
  const input = show(JSON.stringify(item.input));

  return (
    <li className="bg-paper-sunken flex flex-col gap-1 rounded-md px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Wrench aria-hidden className="text-ink-muted size-3.5" />
        <code className="font-mono text-xs font-semibold">{item.name}</code>
        <Badge tone={item.server ? 'warn' : 'ok'}>
          {item.server ? t('assistant.runsOnServer') : t('assistant.runsHere')}
        </Badge>
        {item.result && (
          <Badge tone={item.result.declined ? 'muted' : item.result.ok ? 'ok' : 'danger'}>
            {item.result.declined
              ? t('assistant.declined')
              : item.result.ok
                ? t('assistant.succeeded')
                : t('assistant.failed')}
          </Badge>
        )}
      </div>
      <code className="text-ink-muted font-mono text-xs break-all">
        {input.length > 240 ? `${input.slice(0, 240)}…` : input}
      </code>
    </li>
  );
}

export function AssistantPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const initial = useInitialInput();
  const { settings, update } = useAiSettings();
  const { settings: agentSettings, update: updateAgents } = useAgentSettings();
  const assistant = useAssistant();
  const { state } = assistant;
  const taskParam = params.get('task');
  const [kind, setKind] = useState<TaskKind>(isTaskKind(taskParam) ? taskParam : 'explain');
  const [material, setMaterial] = useState(initial ?? '');
  const [preview, setPreview] = useState<PreparedInput | null>(null);
  const [reveal, setReveal] = useState(false);
  const running = state.status === 'running';
  const ready = settings.assistant && assistant.hasKey;

  useDocumentTitle(t('assistant.title'));

  // What would be sent, live: the person sees the masking before pressing the button.
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      void prepareInput(material, { redact: settings.redact }).then((prepared) => {
        if (current) {
          setPreview(prepared);
        }
      });
    }, 200);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [material, settings.redact]);

  const mapping = useMemo(() => state.prepared?.mapping ?? preview?.mapping ?? [], [state.prepared, preview]);
  const show = (text: string): string => (reveal ? unmask(text, mapping) : text);
  const tooLong = material.length > MAX_MATERIAL;
  const kindOptions = taskKinds.map((value) => ({ value, label: t(`assistant.task.${value}`) }));

  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow>{t('assistant.eyebrow')}</Eyebrow>
        <Heading level={1}>{t('assistant.title')}</Heading>
        <Text muted className="max-w-3xl">
          {t('assistant.summary')}
        </Text>
      </header>

      <section aria-labelledby="assistant-setup" className="flex max-w-3xl flex-col gap-4">
        <Heading level={2} id="assistant-setup">
          {t('assistant.setupTitle')}
        </Heading>
        <Alert>{t('assistant.privacy')}</Alert>
        <Checkbox
          label={t('assistant.enable')}
          checked={settings.assistant}
          onChange={(event) => {
            update({ assistant: event.target.checked });
          }}
        />
        {settings.assistant && (
          <>
            <AiKeyPanel />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('assistant.model')}>{(props) => <ModelSelect id={props.id} />}</Field>
              <Field label={t('assistant.budget')} hint={t('assistant.budgetHint', { date: pricingAsOf })}>
                {(props) => (
                  <Input
                    {...props}
                    type="number"
                    min={0.05}
                    max={100}
                    step={0.05}
                    value={settings.budgetUsd}
                    onChange={(event) => {
                      const value = Number(event.target.value);

                      if (Number.isFinite(value) && value > 0 && value <= 100) {
                        update({ budgetUsd: value });
                      }
                    }}
                  />
                )}
              </Field>
            </div>
            <Checkbox
              label={t('assistant.redact')}
              checked={settings.redact}
              onChange={(event) => {
                update({ redact: event.target.checked });
              }}
            />
            <Checkbox
              label={t('assistant.serverTools')}
              checked={agentSettings.serverTools}
              onChange={(event) => {
                updateAgents({ serverTools: event.target.checked });
              }}
            />
            <Text muted className="text-xs">
              {t('assistant.toolsHint', { count: assistant.toolCount })}
            </Text>
          </>
        )}
      </section>

      {ready && (
        <section aria-labelledby="assistant-ask" className="flex flex-col gap-4">
          <Heading level={2} id="assistant-ask">
            {t('assistant.askTitle')}
          </Heading>
          <SegmentedControl label={t('assistant.taskLabel')} value={kind} options={kindOptions} onChange={setKind} />
          <Field
            label={t('assistant.material')}
            hint={tooLong ? undefined : t('assistant.materialHint')}
            error={tooLong ? t('assistant.tooLong', { max: MAX_MATERIAL }) : undefined}
          >
            {(props) => (
              <TextArea
                {...props}
                value={material}
                spellCheck={false}
                className="min-h-56 font-mono"
                onFileText={setMaterial}
                onChange={(event) => {
                  setMaterial(event.target.value);
                }}
              />
            )}
          </Field>

          {preview && material.trim() !== '' && (
            <div className="flex flex-col gap-2" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck aria-hidden className="text-ok size-4" />
                <Text className="text-sm">
                  {settings.redact
                    ? t('assistant.maskedCount', { count: preview.maskedCount })
                    : t('assistant.notMasked')}
                </Text>
                {preview.risk !== 'none' && (
                  <Badge tone={preview.risk === 'high' ? 'danger' : 'warn'}>
                    {t('assistant.injectionRisk', { level: t(`assistant.risk_${preview.risk}`) })}
                  </Badge>
                )}
              </div>
              {preview.risk !== 'none' && <Alert tone="warn">{t('assistant.injectionNote')}</Alert>}
              <details className="text-sm">
                <summary className="cursor-pointer">{t('assistant.whatIsSent')}</summary>
                <pre
                  tabIndex={0}
                  className="bg-paper-sunken scroll-clean mt-2 max-h-64 overflow-auto rounded-sm p-3 font-mono text-xs whitespace-pre-wrap"
                >
                  {preview.text}
                </pre>
              </details>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={running || material.trim() === '' || tooLong}
              onClick={() => {
                void assistant.start(kind, material);
              }}
            >
              {t('assistant.explain')}
            </Button>
            <SendsToAnthropicBadge />
            {running && (
              <Button variant="secondary" onClick={assistant.stop}>
                <OctagonX aria-hidden className="size-4" />
                {t('assistant.stop')}
              </Button>
            )}
          </div>
        </section>
      )}

      {state.status !== 'idle' && (
        <section aria-labelledby="assistant-answer" className="flex max-w-3xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Heading level={2} id="assistant-answer">
              {t('assistant.answerTitle')}
            </Heading>
            {mapping.length > 0 && (
              <Checkbox
                label={t('assistant.reveal')}
                checked={reveal}
                onChange={(event) => {
                  setReveal(event.target.checked);
                }}
              />
            )}
          </div>

          <div aria-live="polite" className="flex flex-col gap-3">
            {state.items.map((item, index) =>
              item.kind === 'text' ? (
                <p key={index} className="text-sm leading-6 whitespace-pre-wrap">
                  {show(item.text)}
                </p>
              ) : (
                <ul key={item.id} className="flex flex-col gap-2">
                  <CallRow item={item} show={show} />
                </ul>
              ),
            )}
            {running && !state.pending && (
              <Text muted className="text-sm">
                {t('assistant.working')}
              </Text>
            )}
          </div>

          {state.pending && (
            <div
              role="alertdialog"
              aria-labelledby="confirm-title"
              className="bg-warn-soft flex flex-col gap-3 rounded-md p-4"
            >
              <Heading level={3} id="confirm-title">
                {t('assistant.confirmTitle', { tool: state.pending.name })}
              </Heading>
              <Text className="text-sm">{t('assistant.confirmBody')}</Text>
              <code className="font-mono text-xs break-all">{show(JSON.stringify(state.pending.input))}</code>
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    assistant.decide(true);
                  }}
                >
                  {t('assistant.allow')}
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    assistant.decide(false);
                  }}
                >
                  {t('assistant.decline')}
                </Button>
              </div>
            </div>
          )}

          {state.status === 'error' && state.error && (
            <Alert tone="danger">{t(`assistant.error_${state.error}`)}</Alert>
          )}
          {state.status === 'done' && state.cause && state.cause !== 'done' && (
            <Alert tone="warn">{t(`assistant.cause_${state.cause}`, { budget: formatUsd(settings.budgetUsd) })}</Alert>
          )}

          <dl className="text-ink-muted bg-paper-sunken grid grid-cols-2 gap-x-6 gap-y-1 rounded-md px-4 py-3 font-mono text-xs sm:grid-cols-4">
            <div>
              <dt>{t('assistant.usage.steps')}</dt>
              <dd>{state.steps}</dd>
            </div>
            <div>
              <dt>{t('assistant.usage.input')}</dt>
              <dd>
                {state.usage.inputTokens + (state.usage.cacheReadTokens ?? 0) + (state.usage.cacheWriteTokens ?? 0)}
              </dd>
            </div>
            <div>
              <dt>{t('assistant.usage.output')}</dt>
              <dd>{state.usage.outputTokens}</dd>
            </div>
            <div>
              <dt>{t('assistant.usage.cost')}</dt>
              <dd>{state.costUsd === null ? '–' : formatUsd(state.costUsd)}</dd>
            </div>
          </dl>
        </section>
      )}
    </Container>
  );
}
