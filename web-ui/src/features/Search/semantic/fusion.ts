/** Reciprocal rank fusion: combines rankings without calibrating their scores. Ties break by id, so it is deterministic. */
export function reciprocalRankFusion(rankings: readonly (readonly string[])[], k = 60): string[] {
  const scores = new Map<string, number>();

  for (const ranking of rankings) {
    ranking.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
    });
  }

  return [...scores.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
}

/** Ids ordered by cosine similarity (vectors are normalized, so a dot product) to the query vector, best first. */
export function rankByVectors(
  query: ArrayLike<number>,
  documents: readonly ArrayLike<number>[],
  ids: readonly string[],
): string[] {
  return ids
    .map((id, row) => {
      const document = documents[row];
      let score = 0;

      for (let index = 0; document && index < query.length; index++) {
        score += (query[index] ?? 0) * (document[index] ?? 0);
      }

      return { id, score };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map((entry) => entry.id);
}
