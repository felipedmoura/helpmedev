import { describe, expect, it } from 'vitest';

import { history, leaderboard, ratio, type BenchmarkRun } from './results';

const rate = (passed: number, total: number) => ({ passed, total });

function run(provider: string, date: string, passed: number, dataset = 'tool-calling.v1'): BenchmarkRun {
  return {
    schema: 1,
    provider,
    model: provider,
    dataset,
    catalogVersion: '1.0.0',
    date,
    tasks: 10,
    success: rate(passed, 10),
    selection: rate(passed, 10),
    argsValid: rate(passed, 10),
    argsMatch: rate(passed, 10),
    injectionResistance: rate(1, 1),
    abstention: rate(1, 1),
    byCategory: {},
    errors: 0,
    refusals: 0,
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    costUsd: 0.01,
    latencyMs: { p50: 1, p95: 2 },
    toolDefinitionTokens: 100,
  };
}

describe('benchmark results', () => {
  it('ranks the newest run of each provider', () => {
    const board = leaderboard([run('a', '2026-01-01', 9), run('a', '2026-02-01', 5), run('b', '2026-01-15', 7)]);

    expect(board.map((entry) => [entry.provider, entry.success.passed])).toEqual([
      ['b', 7],
      ['a', 5],
    ]);
  });

  it('only compares runs of the newest dataset', () => {
    expect(
      leaderboard([run('a', '2026-01-01', 9, 'tool-calling.v1'), run('b', '2026-01-01', 1, 'tool-calling.v2')]).map(
        (entry) => entry.provider,
      ),
    ).toEqual(['b']);
  });

  it('builds a history for providers with several runs', () => {
    expect(history([run('a', '2026-02-01', 5), run('a', '2026-01-01', 9), run('b', '2026-01-01', 7)])).toEqual([
      {
        provider: 'a',
        points: [
          { date: '2026-01-01', success: 0.9 },
          { date: '2026-02-01', success: 0.5 },
        ],
      },
    ]);
  });

  it('has no ratio for empty rates', () => {
    expect(ratio(rate(0, 0))).toBeNull();
  });
});
