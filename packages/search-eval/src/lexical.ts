import { rankTools, searchTools, type SearchableText, type SearchableTool } from '@helpmedev/core';

import type { CorpusTool, Ranker } from './types.ts';

export interface Corpus {
  categories: Record<string, Record<string, string>>;
  tools: CorpusTool[];
}

function describer(corpus: Corpus, lang: string): (tool: SearchableTool) => SearchableText {
  const byId = new Map(corpus.tools.map((tool) => [tool.id, tool]));

  return (tool) => {
    const entry = byId.get(tool.id)!;

    return {
      name: entry.name[lang] ?? '',
      description: entry.description[lang] ?? '',
      category: corpus.categories[entry.category]?.[lang] ?? '',
    };
  };
}

const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();

/**
 * The site's search as shipped (`searchTools`): every term must match, and when nothing does, BM25 relevance ranking.
 * Run on the same corpus the semantic methods embed.
 */
export function siteSearch(corpus: Corpus): Ranker {
  return {
    id: 'site',
    async rank(query, lang) {
      return searchTools(corpus.tools as SearchableTool[], query, describer(corpus, lang)).map((tool) => tool.id);
    },
  };
}

/** The BM25 stage alone (what `site` falls back to), ranking every query by relevance. */
export function bm25(corpus: Corpus): Ranker {
  return {
    id: 'bm25',
    async rank(query, lang) {
      return rankTools(corpus.tools as SearchableTool[], query, describer(corpus, lang)).map((tool) => tool.id);
    },
  };
}

/**
 * The search before ADR 0026, frozen as a snapshot so the improvement stays measurable: every whitespace-separated
 * term must appear as a substring of the name, description, category, id or tags. Nothing else.
 */
export function siteSearchV0(corpus: Corpus): Ranker {
  return {
    id: 'site-v0',
    async rank(query, lang) {
      const terms = fold(query).split(/\s+/).filter(Boolean);
      const describeIn = describer(corpus, lang);

      return corpus.tools
        .map((tool) => {
          const text = describeIn(tool);
          const name = fold(text.name);
          const haystack = fold([name, text.description, text.category, tool.id, ...tool.tags].join(' '));

          return { id: tool.id, matches: terms.every((term) => haystack.includes(term)), score: terms.filter((term) => name.includes(term)).length };
        })
        .filter((entry) => entry.matches)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.id);
    },
  };
}
