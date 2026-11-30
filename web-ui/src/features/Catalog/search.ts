import { normalizeText } from '_utils/str';

import { rankBm25, scoreBm25, type Bm25Document } from './bm25';

/** What the search needs of a tool: its id and tags (the localized texts come from `describe`). */
export interface SearchableTool {
  id: string;
  tags: readonly string[];
}

export interface SearchableText {
  name: string;
  description: string;
  category: string;
}

/**
 * Every whitespace-separated term must appear in the tool's localized name, description, category, id or tags;
 * name matches rank first. This is what people want when they type keywords ("json minify").
 */
function matchEveryTerm<Tool extends SearchableTool>(
  tools: readonly Tool[],
  terms: readonly string[],
  describe: (tool: Tool) => SearchableText,
): Tool[] {
  return tools
    .map((tool) => {
      const text = describe(tool);
      const name = normalizeText(text.name);
      const haystack = normalizeText([name, text.description, text.category, tool.id, ...tool.tags].join(' '));
      const matches = terms.every((term) => haystack.includes(term));
      const score = terms.filter((term) => name.includes(term)).length;

      return { tool, matches, score };
    })
    .filter((entry) => entry.matches)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.tool);
}

function toDocuments<Tool extends SearchableTool>(
  tools: readonly Tool[],
  describe: (tool: Tool) => SearchableText,
): Bm25Document[] {
  return tools.map((tool) => {
    const text = describe(tool);

    return { id: tool.id, title: text.name, body: [text.description, text.category, tool.id, ...tool.tags].join(' ') };
  });
}

/**
 * Tools ranked by BM25 relevance to a free-form query: words may match anywhere, in any order, by prefix, and the
 * best tools come first. Finds tools for questions that no single tool's text repeats word for word.
 */
export function rankTools<Tool extends SearchableTool>(
  tools: readonly Tool[],
  query: string,
  describe: (tool: Tool) => SearchableText,
): Tool[] {
  const byId = new Map(tools.map((tool) => [tool.id, tool]));

  return rankBm25(toDocuments(tools, describe), query).flatMap((id) => byId.get(id) ?? []);
}

/**
 * Keyword queries keep the strict set (every term must match, so the list stays short and precise), ordered by
 * relevance. When nothing matches strictly, as with a question, the search relaxes to relevance ranking instead of
 * showing nothing.
 */
export function searchTools<Tool extends SearchableTool>(
  tools: readonly Tool[],
  query: string,
  describe: (tool: Tool) => SearchableText,
): Tool[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);

  if (terms.length === 0) {
    return [...tools];
  }

  const strict = matchEveryTerm(tools, terms, describe);

  if (strict.length === 0) {
    return rankTools(tools, query, describe);
  }

  // Same set as before; only the order changes. Array.prototype.sort is stable, so ties keep the name-match order.
  const scores = scoreBm25(toDocuments(tools, describe), query);

  return [...strict].sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
}
