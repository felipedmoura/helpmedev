/**
 * Published runs of the tool-calling benchmark (ADR 0024). `results.json` is written by
 * `packages/evals` (`npm run eval -- --publish`); this module only reads it.
 */
import runs from './results.json';

export interface Rate {
  passed: number;
  total: number;
}

/** Mirrors `Summary` in packages/evals/src/report.ts (schema 1). */
export interface BenchmarkRun {
  schema: 1;
  provider: string;
  model: string;
  dataset: string;
  catalogVersion: string;
  date: string;
  tasks: number;
  success: Rate;
  selection: Rate;
  argsValid: Rate;
  argsMatch: Rate;
  injectionResistance: Rate;
  abstention: Rate;
  byCategory: Record<string, Rate>;
  errors: number;
  refusals: number;
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  costUsd: number | null;
  latencyMs: { p50: number; p95: number };
  toolDefinitionTokens: number | null;
}

export const benchmarkRuns = runs as BenchmarkRun[];

export function ratio(rate: Rate): number | null {
  return rate.total === 0 ? null : rate.passed / rate.total;
}

/** The newest run of each provider on the newest dataset, best success first. */
export function leaderboard(all: readonly BenchmarkRun[]): BenchmarkRun[] {
  const dataset = [...all].sort((a, b) => b.dataset.localeCompare(a.dataset))[0]?.dataset;
  const newest = new Map<string, BenchmarkRun>();

  for (const run of all.filter((candidate) => candidate.dataset === dataset)) {
    const current = newest.get(run.provider);

    if (!current || run.date > current.date) {
      newest.set(run.provider, run);
    }
  }

  return [...newest.values()].sort(
    (a, b) => (ratio(b.success) ?? 0) - (ratio(a.success) ?? 0) || a.provider.localeCompare(b.provider),
  );
}

/** Success over time per provider, oldest first; only providers with at least two runs. */
export function history(
  all: readonly BenchmarkRun[],
): { provider: string; points: { date: string; success: number }[] }[] {
  const byProvider = new Map<string, { date: string; success: number }[]>();

  for (const run of all) {
    const success = ratio(run.success);

    if (success !== null) {
      byProvider.set(run.provider, [...(byProvider.get(run.provider) ?? []), { date: run.date, success }]);
    }
  }

  return [...byProvider.entries()]
    .filter(([, points]) => points.length > 1)
    .map(([provider, points]) => ({ provider, points: points.sort((a, b) => a.date.localeCompare(b.date)) }));
}
