import { locales, type Locale } from '_enums/Locale';
import type { ToolManifest } from '_features/Tools/types';

/**
 * What the search sees of each tool, per language: the text the lexical search matches and the text embedded for
 * semantic search (ADR 0026). One builder feeds the benchmark corpus, the build-time embeddings and the freshness test.
 */
export interface CorpusEntry {
  id: string;
  category: string;
  tags: readonly string[];
  name: Record<Locale, string>;
  description: Record<Locale, string>;
}

export interface Corpus {
  schema: 1;
  /** Category names per language, as the lexical search sees them. */
  categories: Record<string, Record<Locale, string>>;
  tools: CorpusEntry[];
}

export function buildCorpus(
  tools: readonly ToolManifest[],
  categoryNames: Record<string, Record<Locale, string>>,
): Corpus {
  const pick = (read: (locale: Locale) => string): Record<Locale, string> =>
    Object.fromEntries(locales.map((locale) => [locale, read(locale)])) as Record<Locale, string>;

  return {
    schema: 1,
    categories: categoryNames,
    tools: tools.map((tool) => ({
      id: tool.id,
      category: tool.category,
      tags: tool.tags,
      name: pick((locale) => tool.messages[locale].name),
      description: pick((locale) => tool.messages[locale].description),
    })),
  };
}

/** The text of one tool in one language, in the order the semantic model reads it. */
export function embeddingText(entry: CorpusEntry, locale: Locale): string {
  return `${entry.name[locale]}. ${entry.description[locale]} ${entry.tags.join(', ')}`;
}
