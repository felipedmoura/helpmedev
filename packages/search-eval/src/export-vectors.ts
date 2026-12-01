#!/usr/bin/env node
/**
 * Precomputes the vectors of every tool in every language with the browser's own pipeline and writes them next to
 * the semantic search code (int8, base64): node src/export-vectors.ts
 * Rerun it after changing a tool's name, description or tags (a web-ui test fails when the file is stale).
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { embeddingText, type CorpusEntry } from '@helpmedev/core';

import { corpusHash } from '../../../web-ui/src/features/Search/semantic/hash.ts';
import { dot } from '../../../web-ui/src/features/Search/semantic/embedder.ts';
import { firstHit } from './metrics.ts';
import type { Corpus } from './lexical.ts';
import type { SearchQuery } from './types.ts';
import { loadEmbedder } from './wasm.ts';

const root = new URL('../../../web-ui/src/features/Search/semantic/', import.meta.url);
const model = JSON.parse(readFileSync(new URL('model.json', root), 'utf8')) as { name: string; revision: string; dimensions: number };
const corpus = JSON.parse(readFileSync(new URL('../datasets/tool-corpus.json', import.meta.url), 'utf8')) as Corpus;
const questions = readFileSync(new URL('../datasets/tool-search.v1.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line.trim() !== '' && !line.startsWith('//'))
  .map((line) => JSON.parse(line) as SearchQuery);

const SCALE = 127;
const languages = ['en', 'pt', 'es', 'fr'];
const ids = corpus.tools.map((tool) => tool.id);
const embedder = await loadEmbedder();

const texts: Record<string, string[]> = {};
const vectors: Record<string, string> = {};
const exact: Record<string, Float32Array[]> = {};
const quantized: Record<string, Float32Array[]> = {};

for (const lang of languages) {
  texts[lang] = corpus.tools.map((tool) => embeddingText(tool as unknown as CorpusEntry, lang as never));
  exact[lang] = await embedder.embed(texts[lang]!, 'passage');

  const bytes = new Int8Array(exact[lang]!.length * model.dimensions);

  exact[lang]!.forEach((vector, row) => {
    vector.forEach((value, column) => {
      bytes[row * model.dimensions + column] = Math.max(-127, Math.min(127, Math.round(value * SCALE)));
    });
  });

  quantized[lang] = exact[lang]!.map((_, row) => Float32Array.from(bytes.slice(row * model.dimensions, (row + 1) * model.dimensions), (value) => value / SCALE));
  vectors[lang] = Buffer.from(bytes.buffer).toString('base64');
  console.error(`embedded ${lang}`);
}

writeFileSync(
  new URL('tool-vectors.json', root),
  `${JSON.stringify({ model: model.name, revision: model.revision, dimensions: model.dimensions, scale: SCALE, corpusHash: corpusHash(model.revision, ids, texts), ids, vectors })}\n`,
);

// How much does int8 change the answers? Same queries, dense ranking with float vs int8 documents.
let same = 0;
let hitsExact = 0;
let hitsQuantized = 0;

for (const query of questions) {
  const [vector] = await embedder.embed([query.query], 'query');
  const rank = (docs: Float32Array[]): string[] => ids.map((id, index) => ({ id, score: dot(vector!, docs[index]!) })).sort((a, b) => b.score - a.score).map((entry) => entry.id);
  const a = rank(exact[query.lang]!);
  const b = rank(quantized[query.lang]!);

  same += a[0] === b[0] ? 1 : 0;
  hitsExact += firstHit(a, query.expected) === 1 ? 1 : 0;
  hitsQuantized += firstHit(b, query.expected) === 1 ? 1 : 0;
}

console.log(`tool-vectors.json: ${ids.length} tools x ${languages.length} languages, ${model.dimensions} dimensions`);
console.log(`int8 vs float32 (dense only, ${questions.length} questions): same top-1 on ${same}, recall@1 ${hitsExact} -> ${hitsQuantized}`);
