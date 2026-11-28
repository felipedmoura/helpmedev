import type { ToolManifest } from '_features/Tools/types';
import { normalizeText } from '_utils/str';

export interface SearchableText {
  name: string;
  description: string;
  category: string;
}

/**
 * Every whitespace-separated term must appear in the tool's localized name,
 * description, category, id or tags. Name matches rank first.
 */
export function searchTools(
  tools: readonly ToolManifest[],
  query: string,
  describe: (tool: ToolManifest) => SearchableText,
): ToolManifest[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);

  if (terms.length === 0) {
    return [...tools];
  }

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
