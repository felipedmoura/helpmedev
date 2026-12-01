import { useEffect, useState } from 'react';

import { semanticEngine } from './engine';
import { rankByVectors, reciprocalRankFusion } from './fusion';
import { decodeLanguage, type ToolVectors } from './vectors';

/** How many tools the semantic ranking shows: it ranks everything, so the list needs a cut. */
export const SEMANTIC_RESULTS = 12;
const DEBOUNCE_MS = 120;

interface Loaded {
  ids: string[];
  documents: Float32Array[];
}

const loaded = new Map<string, Promise<Loaded>>();

/** The precomputed tool vectors of one language, loaded on demand in their own chunk. */
function loadVectors(language: string): Promise<Loaded> {
  let promise = loaded.get(language);

  if (!promise) {
    promise = import('./tool-vectors.json').then((module) => {
      const file = module.default as unknown as ToolVectors;

      return { ids: file.ids, documents: decodeLanguage(file, language) };
    });
    loaded.set(language, promise);
  }

  return promise;
}

export interface SemanticRanking {
  query: string;
  language: string;
  /** Tool ids, best first. */
  ids: string[];
}

/**
 * Tool ids ranked by BM25 and by meaning together (reciprocal rank fusion), or null while the model is not ready or
 * the answer for the current query has not arrived. Callers keep showing keyword results until then.
 */
export function useSemanticRanking(
  query: string,
  language: string,
  enabled: boolean,
  keywordIds: readonly string[],
): SemanticRanking | null {
  const [ranking, setRanking] = useState<SemanticRanking | null>(null);
  // The keyword leg changes with the query only; its identity changes every render, so key the effect on its content.
  const keywordKey = keywordIds.join(',');

  useEffect(() => {
    if (!enabled || !query.trim()) {
      return;
    }

    let current = true;
    const timer = setTimeout(() => {
      void Promise.all([semanticEngine.embed(query), loadVectors(language)])
        .then(([vector, { ids, documents }]) => {
          if (current) {
            setRanking({
              query,
              language,
              ids: reciprocalRankFusion([
                keywordKey ? keywordKey.split(',') : [],
                rankByVectors(vector, documents, ids),
              ]).slice(0, SEMANTIC_RESULTS),
            });
          }
        })
        .catch(() => {
          // The model stopped or failed: the keyword results stay on screen.
        });
    }, DEBOUNCE_MS);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, language, enabled, keywordKey]);

  return ranking?.query === query && ranking.language === language ? ranking : null;
}
