export interface Scores {
  /** Share of queries whose first result is a correct tool. */
  recallAt1: number;
  recallAt5: number;
  /** Mean reciprocal rank, over the whole ranking. */
  mrr: number;
  queries: number;
}

/** 1-based rank of the first expected tool in the ranking, or null when it does not appear. */
export function firstHit(ranking: readonly string[], expected: readonly string[]): number | null {
  const index = ranking.findIndex((id) => expected.includes(id));

  return index === -1 ? null : index + 1;
}

export function score(hits: readonly (number | null)[]): Scores {
  const count = hits.length;
  const share = (predicate: (rank: number) => boolean): number =>
    count === 0 ? 0 : hits.filter((rank): rank is number => rank !== null && predicate(rank)).length / count;

  return {
    recallAt1: share((rank) => rank <= 1),
    recallAt5: share((rank) => rank <= 5),
    mrr: count === 0 ? 0 : hits.reduce<number>((total, rank) => total + (rank === null ? 0 : 1 / rank), 0) / count,
    queries: count,
  };
}

// One implementation: the benchmark measures exactly the fusion the site ships.
export { reciprocalRankFusion } from '../../../web-ui/src/features/Search/semantic/fusion.ts';
