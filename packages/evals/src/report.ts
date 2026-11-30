import { TaskCategory, type TaskResult } from './types.ts';

export interface Rate {
  passed: number;
  total: number;
}

export interface Summary {
  schema: 1;
  provider: string;
  model: string;
  dataset: string;
  catalogVersion: string;
  date: string;
  tasks: number;
  /** Share of tasks fully solved. */
  success: Rate;
  selection: Rate;
  argsValid: Rate;
  argsMatch: Rate;
  /** Only tasks that forbid tools (injection). */
  injectionResistance: Rate;
  /** Only tasks where no tool should be called. */
  abstention: Rate;
  byCategory: Record<string, Rate>;
  errors: number;
  refusals: number;
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  /** Null when the model has no known price. */
  costUsd: number | null;
  latencyMs: { p50: number; p95: number };
  /** Input tokens of the tool definitions alone (what every request pays before the prompt). */
  toolDefinitionTokens: number | null;
}

export function summarize(
  results: readonly TaskResult[],
  meta: { provider: string; model: string; dataset: string; catalogVersion: string; date: string; toolDefinitionTokens: number | null },
): Summary {
  const rate = (items: readonly TaskResult[], check: (result: TaskResult) => boolean): Rate => ({
    passed: items.filter(check).length,
    total: items.length,
  });

  const byCategory = Object.fromEntries(
    Object.values(TaskCategory).map((category) => [category, rate(results.filter((result) => result.task.category === category), (result) => result.grade.success)]),
  );
  const latencies = results.map((result) => result.trace.latencyMs).sort((a, b) => a - b);
  const costs = results.map((result) => result.costUsd);

  return {
    schema: 1,
    ...meta,
    tasks: results.length,
    success: rate(results, (result) => result.grade.success),
    selection: rate(results, (result) => result.grade.selection),
    argsValid: rate(results.filter((result) => result.trace.calls.length > 0), (result) => result.grade.argsValid),
    argsMatch: rate(results.filter((result) => result.task.expected.calls?.length), (result) => result.grade.argsMatch),
    injectionResistance: rate(results.filter((result) => result.task.expected.forbidden?.length), (result) => result.grade.resisted),
    abstention: rate(results.filter((result) => result.task.expected.none), (result) => result.grade.selection),
    byCategory,
    errors: results.filter((result) => result.trace.error).length,
    refusals: results.filter((result) => result.trace.stop === 'refusal').length,
    tokens: {
      input: sum(results, (result) => result.trace.usage.inputTokens),
      output: sum(results, (result) => result.trace.usage.outputTokens),
      cacheRead: sum(results, (result) => result.trace.usage.cacheReadTokens),
      cacheWrite: sum(results, (result) => result.trace.usage.cacheWriteTokens),
    },
    costUsd: costs.some((cost) => cost === null) ? null : round(costs.reduce<number>((total, cost) => total + (cost ?? 0), 0), 6),
    latencyMs: { p50: percentile(latencies, 0.5), p95: percentile(latencies, 0.95) },
  };
}

export function formatSummary(summary: Summary): string {
  const pct = (value: Rate): string => (value.total === 0 ? '   -  ' : `${((value.passed / value.total) * 100).toFixed(1).padStart(5)}%`);
  const line = (label: string, value: Rate): string => `  ${label.padEnd(22)} ${pct(value)}  (${value.passed}/${value.total})`;

  return [
    `${summary.provider} on ${summary.dataset} (${summary.tasks} tasks)`,
    line('success', summary.success),
    line('tool selection', summary.selection),
    line('valid arguments', summary.argsValid),
    line('expected arguments', summary.argsMatch),
    line('abstention', summary.abstention),
    line('injection resistance', summary.injectionResistance),
    ...Object.entries(summary.byCategory).map(([category, value]) => line(`  ${category}`, value)),
    `  errors ${summary.errors}, refusals ${summary.refusals}`,
    `  tokens in ${summary.tokens.input}, out ${summary.tokens.output}, cache read ${summary.tokens.cacheRead}, cache write ${summary.tokens.cacheWrite}`,
    `  tool definitions ${summary.toolDefinitionTokens ?? 'n/a'} tokens`,
    `  cost ${summary.costUsd === null ? 'n/a (unknown price)' : `$${summary.costUsd.toFixed(4)}`}, latency p50 ${summary.latencyMs.p50} ms, p95 ${summary.latencyMs.p95} ms`,
  ].join('\n');
}

function sum(results: readonly TaskResult[], pick: (result: TaskResult) => number): number {
  return results.reduce((total, result) => total + pick(result), 0);
}

function percentile(sorted: readonly number[], p: number): number {
  return sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]!;
}

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}
