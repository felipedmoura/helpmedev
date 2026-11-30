export interface SearchQuery {
  id: string;
  lang: string;
  query: string;
  /** Tool ids that count as a correct answer. */
  expected: readonly string[];
}

export interface CorpusTool {
  id: string;
  category: string;
  tags: readonly string[];
  name: Record<string, string>;
  description: Record<string, string>;
}

/** A search method: ranks every tool for a query in one language, best first. A method may return fewer tools (a miss). */
export interface Ranker {
  readonly id: string;
  /** Called once per language before ranking, e.g. to embed the corpus. */
  prepare?(lang: string): Promise<void>;
  rank(query: string, lang: string): Promise<string[]>;
}
