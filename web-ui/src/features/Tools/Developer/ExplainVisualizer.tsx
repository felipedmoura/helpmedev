import { useMemo, useState } from 'react';

import { ExplainButton } from '_features/Assistant/ExplainButton';
import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane } from '_layout/tool';
import { Alert, Badge, Button, TextArea } from '_ui';

import { parseExplain, type ExplainWarning, type PlanNode } from './explain';
import { EXPLAIN_SAMPLE } from './explain.samples';

type T = ReturnType<typeof useToolTranslation>['t'];

const ms = (value: number): string =>
  `${new Intl.NumberFormat(undefined, { maximumFractionDigits: value < 10 ? 3 : 1 }).format(value)} ms`;
const count = (value: number): string => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
const factor = (value: number): string =>
  value >= 1 ? `×${count(Math.round(value))}` : `÷${count(Math.round(1 / value))}`;

function heat(percent: number | undefined): string {
  if (percent === undefined || percent < 10) {
    return 'bg-accent/10';
  }

  return percent < 30 ? 'bg-warn/20' : 'bg-danger/20';
}

function Title({ node }: { node: PlanNode }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-1.5">
      {node.label && <span className="text-ink-muted font-mono text-xs">{node.label}</span>}
      <strong className="font-semibold">{node.type}</strong>
      {node.index && node.relation && <span className="text-ink-muted">using</span>}
      {node.index && <span className="font-mono text-xs">{node.index}</span>}
      {node.relation && <span className="text-ink-muted">on</span>}
      {node.relation && <span className="font-mono text-xs">{node.relation}</span>}
      {node.alias && <span className="text-ink-muted font-mono text-xs">{node.alias}</span>}
    </span>
  );
}

function NodeRow({ node, t }: { node: PlanNode; t: T }) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="bg-paper-raised relative overflow-hidden rounded-md px-3 py-2">
        {node.percent !== undefined && (
          <div
            aria-hidden
            className={`absolute inset-y-0 left-0 ${heat(node.percent)}`}
            style={{ width: `${node.percent}%` }}
          />
        )}
        <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <Title node={node} />
          <span className="text-ink-muted flex flex-wrap items-center gap-x-3 font-mono text-xs">
            {node.neverExecuted ? (
              <span>{t('neverExecuted')}</span>
            ) : (
              <>
                {node.exclusiveTime !== undefined && (
                  <span className="text-ink font-semibold">
                    {ms(node.exclusiveTime)} · {count(node.percent ?? 0)}%
                  </span>
                )}
                {node.actualRows !== undefined && (
                  <span>
                    {t('rowsActual', { actual: count(node.actualRows), estimated: count(node.planRows ?? 0) })}
                  </span>
                )}
                {node.actualRows === undefined && node.planRows !== undefined && (
                  <span>{t('rowsEstimated', { rows: count(node.planRows) })}</span>
                )}
                {(node.loops ?? 1) > 1 && <span>{t('loops', { count: node.loops })}</span>}
                {node.totalCost !== undefined && <span>{t('cost', { cost: count(node.totalCost) })}</span>}
              </>
            )}
          </span>
        </div>
        {(node.warnings.length > 0 || node.details.length > 0) && (
          <div className="relative mt-1.5 flex flex-col gap-1">
            {node.warnings.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {node.warnings.map((warning) => (
                  <Badge key={warning} tone={warning === 'estimate' ? 'warn' : 'danger'}>
                    {warning === 'estimate' && node.estimateFactor
                      ? `${t('warn_estimate')} ${factor(node.estimateFactor)}`
                      : t(`warn_${warning}`)}
                  </Badge>
                ))}
              </div>
            )}
            {node.details.map(([label, value], index) => (
              <p key={index} className="text-ink-muted font-mono text-xs break-all">
                {label && <span className="text-ink">{label}: </span>}
                {value}
              </p>
            ))}
          </div>
        )}
      </div>
      {node.children.length > 0 && (
        <ul className="ml-3 flex flex-col gap-1.5 border-l border-current/15 pl-3">
          {node.children.map((child) => (
            <NodeRow key={child.id} node={child} t={t} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ExplainVisualizer() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? EXPLAIN_SAMPLE);
  const result = useMemo(() => parseExplain(input), [input]);
  const plan = result.ok ? result.plan : undefined;
  const slowest = plan
    ? plan.nodes
        .filter((node) => (node.exclusiveTime ?? 0) > 0)
        .sort((a, b) => (b.exclusiveTime ?? 0) - (a.exclusiveTime ?? 0))
        .slice(0, 5)
    : [];
  const warnings = plan ? [...new Set(plan.nodes.flatMap((node) => node.warnings))] : [];

  return (
    <div className="flex flex-col gap-5">
      <ToolPane
        title={t('plan')}
        actions={
          <>
            <ExplainButton kind="plan" text={input} />
            <HistoryMenu value={input} onRestore={setInput} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput(EXPLAIN_SAMPLE);
              }}
            >
              {t('sample')}
            </Button>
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
          aria-label={t('plan')}
          value={input}
          onFileText={setInput}
          spellCheck={false}
          placeholder={t('placeholder')}
          className="min-h-40 font-mono text-xs"
          onChange={(event) => {
            setInput(event.target.value);
          }}
        />
      </ToolPane>

      {!result.ok
        ? result.error !== 'empty' && <Alert tone="danger">{t(`error_${result.error}`)}</Alert>
        : plan && (
            <>
              <section aria-label={t('summary')} className="flex flex-wrap items-center gap-2">
                {plan.executionTime !== undefined && (
                  <Badge tone="accent">{t('executionTime', { time: ms(plan.executionTime) })}</Badge>
                )}
                {plan.planningTime !== undefined && <Badge>{t('planningTime', { time: ms(plan.planningTime) })}</Badge>}
                <Badge>{t('nodes', { count: plan.nodes.length })}</Badge>
                {!plan.analyzed && <Badge tone="warn">{t('notAnalyzed')}</Badge>}
              </section>

              {slowest.length > 0 && (
                <section aria-label={t('slowest')} className="flex flex-col gap-2">
                  <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{t('slowest')}</h2>
                  <ol className="flex flex-col gap-1">
                    {slowest.map((node) => (
                      <li key={node.id} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 text-sm">
                        <span className="bg-paper-sunken relative h-2 overflow-hidden rounded-full">
                          <span
                            className={`absolute inset-y-0 left-0 ${heat(node.percent)}`}
                            style={{ width: `${node.percent ?? 0}%` }}
                          />
                        </span>
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-mono text-xs font-semibold">
                            {ms(node.exclusiveTime ?? 0)} · {count(node.percent ?? 0)}%
                          </span>
                          <Title node={node} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section aria-label={t('tree')} className="flex flex-col gap-2">
                <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{t('tree')}</h2>
                <ul className="flex flex-col gap-1.5">
                  <NodeRow node={plan.root} t={t} />
                </ul>
              </section>

              {warnings.length > 0 && (
                <section aria-label={t('whatToDo')} className="bg-paper-raised flex flex-col gap-2 rounded-lg p-4">
                  <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{t('whatToDo')}</h2>
                  <dl className="flex flex-col gap-2 text-sm">
                    {warnings.map((warning: ExplainWarning) => (
                      <div key={warning}>
                        <dt className="font-semibold">{t(`warn_${warning}`)}</dt>
                        <dd className="text-ink-muted">{t(`tip_${warning}`)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </>
          )}
    </div>
  );
}
