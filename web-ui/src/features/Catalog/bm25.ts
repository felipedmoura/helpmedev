import { normalizeText } from '_utils/str';

/**
 * Okapi BM25 over a handful of short documents (ADR 0026). It ranks tools for questions such as "turn a long docker
 * run command into a compose file", where requiring every word to appear finds nothing. Words match exactly or by
 * prefix (so partial typing works), name matches weigh more, and weak matches are cut off.
 */
export interface Bm25Document {
  id: string;
  /** Short, high-signal text (the tool's name): its words count extra. */
  title: string;
  /** Everything else: description, category, id, tags. */
  body: string;
}

const K1 = 1.2;
const B = 0.75;
/** Name words count this many times. */
const TITLE_WEIGHT = 3;
/** A prefix match (the word starts with the query term) counts this much of an exact match. */
const PREFIX_WEIGHT = 0.6;
const MIN_PREFIX_LENGTH = 3;
/** Results scoring below this share of the best score are dropped. */
const CUTOFF = 0.25;

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1);
}

interface Indexed {
  id: string;
  /** Token → weighted frequency. */
  tf: Map<string, number>;
  length: number;
}

function index(document: Bm25Document): Indexed {
  const tf = new Map<string, number>();
  let length = 0;

  for (const [text, weight] of [
    [document.title, TITLE_WEIGHT],
    [document.body, 1],
  ] as const) {
    for (const token of tokenize(text)) {
      tf.set(token, (tf.get(token) ?? 0) + weight);
      length += weight;
    }
  }

  return { id: document.id, tf, length };
}

/** BM25 score of every document that shares at least one word with the query. */
export function scoreBm25(documents: readonly Bm25Document[], query: string): Map<string, number> {
  const terms = [...new Set(tokenize(query))];

  if (terms.length === 0 || documents.length === 0) {
    return new Map();
  }

  const indexed = documents.map(index);
  const average = indexed.reduce((total, doc) => total + doc.length, 0) / indexed.length;

  /** Weighted frequency of a query term in a document: exact matches plus discounted prefix matches. */
  const frequency = (doc: Indexed, term: string): number => {
    let total = doc.tf.get(term) ?? 0;

    if (term.length >= MIN_PREFIX_LENGTH) {
      for (const [token, count] of doc.tf) {
        if (token !== term && token.startsWith(term)) {
          total += count * PREFIX_WEIGHT;
        }
      }
    }

    return total;
  };

  const scores = new Map<string, number>(indexed.map((doc) => [doc.id, 0]));

  for (const term of terms) {
    const tfs = indexed.map((doc) => frequency(doc, term));
    const containing = tfs.filter((value) => value > 0).length;
    const idf = Math.log(1 + (indexed.length - containing + 0.5) / (containing + 0.5));

    indexed.forEach((doc, position) => {
      const tf = tfs[position] ?? 0;

      if (tf > 0) {
        scores.set(
          doc.id,
          (scores.get(doc.id) ?? 0) + (idf * tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / average)),
        );
      }
    });
  }

  return new Map([...scores].filter(([, score]) => score > 0));
}

/** Ids ordered by relevance to the query; documents that share no word with it, or match weakly, are left out. */
export function rankBm25(documents: readonly Bm25Document[], query: string): string[] {
  const ranked = [...scoreBm25(documents, query)].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const best = ranked[0]?.[1] ?? 0;

  return ranked.filter(([, score]) => score >= best * CUTOFF).map(([id]) => id);
}
