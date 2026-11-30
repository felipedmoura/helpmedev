#!/usr/bin/env node
/**
 * Retrieval benchmark of the tool search (ADR 0026).
 *
 *   node src/cli.ts                                   # site search, BM25 and every embedding model
 *   node src/cli.ts --methods site,bm25,e5-small      # a subset (add hybrid:<model> for RRF of BM25 and the model)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { denseModels, denseRanker, type DenseRanker } from './dense.ts';
import { bm25, siteSearch, siteSearchV0, type Corpus } from './lexical.ts';
import { firstHit, reciprocalRankFusion, score, type Scores } from './metrics.ts';
import type { Ranker, SearchQuery } from './types.ts';

const { values } = parseArgs({
  options: {
    methods: { type: 'string' },
    dataset: { type: 'string', default: 'tool-search.v1' },
    out: { type: 'string', default: 'results' },
  },
});

const dataset = (name: string): URL => new URL(`../datasets/${name}`, import.meta.url);
const corpus = JSON.parse(readFileSync(dataset('tool-corpus.json'), 'utf8')) as Corpus;
const queries = readFileSync(dataset(`${values.dataset}.jsonl`), 'utf8')
  .split('\n')
  .filter((line) => line.trim() !== '' && !line.startsWith('//'))
  .map((line) => JSON.parse(line) as SearchQuery);

const known = new Set(corpus.tools.map((tool) => tool.id));
const unknown = queries.flatMap((query) => query.expected.filter((id) => !known.has(id)).map((id) => `${query.id}: ${id}`));

if (unknown.length > 0) {
  console.error(`Unknown tool ids in the dataset:\n  ${unknown.join('\n  ')}`);
  process.exit(1);
}

const wanted = (values.methods ?? ['site-v0', 'site', 'bm25', ...denseModels.map((model) => model.key), ...denseModels.map((model) => `hybrid:${model.key}`)].join(',')).split(',');
const dense = new Map<string, DenseRanker>();

async function build(method: string): Promise<Ranker> {
  if (method === 'site-v0') {
    return siteSearchV0(corpus);
  }

  if (method === 'site') {
    return siteSearch(corpus);
  }

  if (method === 'bm25') {
    return bm25(corpus);
  }

  const hybrid = method.startsWith('hybrid:');
  const key = hybrid ? method.slice('hybrid:'.length) : method;
  const model = denseModels.find((candidate) => candidate.key === key);

  if (!model) {
    throw new Error(`Unknown method ${method}`);
  }

  if (!dense.has(key)) {
    dense.set(key, await denseRanker(model, corpus));
  }

  const semantic = dense.get(key)!;

  if (!hybrid) {
    return semantic;
  }

  const lexical = bm25(corpus);

  return {
    id: method,
    prepare: (lang) => semantic.prepare!(lang),
    async rank(query, lang) {
      return reciprocalRankFusion([await lexical.rank(query, lang), await semantic.rank(query, lang)]);
    },
  };
}

interface Row {
  method: string;
  overall: Scores;
  byLanguage: Record<string, Scores>;
  /** Median query latency in ms (dense methods), setup time and download size. */
  queryMs: number | null;
  setupMs: number | null;
  downloadMb: number | null;
}

const rows: Row[] = [];

for (const method of wanted) {
  const ranker = await build(method);
  const hits = new Map<string, (number | null)[]>();

  for (const query of queries) {
    const ranking = await ranker.rank(query.query, query.lang);
    const list = hits.get(query.lang) ?? [];

    list.push(firstHit(ranking, query.expected));
    hits.set(query.lang, list);
  }

  const semantic = dense.get(method.replace('hybrid:', ''));
  const times = [...(semantic?.queryMs ?? [])].sort((a, b) => a - b);

  rows.push({
    method,
    overall: score([...hits.values()].flat()),
    byLanguage: Object.fromEntries([...hits.entries()].map(([lang, list]) => [lang, score(list)])),
    queryMs: times.length > 0 ? Math.round(times[Math.floor(times.length / 2)]!) : null,
    setupMs: semantic ? Math.round(semantic.setupMs) : null,
    downloadMb: semantic ? Number((semantic.downloadBytes() / 1e6).toFixed(1)) : null,
  });
  console.error(`done: ${method}`);
}

const pct = (value: number): string => `${(value * 100).toFixed(1).padStart(5)}%`;
const languages = ['en', 'pt', 'es', 'fr'];

console.log(`\n${queries.length} queries over ${corpus.tools.length} tools (${values.dataset})\n`);
console.log(`${'method'.padEnd(22)} ${'R@1'.padStart(6)} ${'R@5'.padStart(6)} ${'MRR'.padStart(6)}   ${languages.map((lang) => `R@1 ${lang}`.padStart(8)).join('')}   query  download`);

for (const row of rows) {
  console.log(
    `${row.method.padEnd(22)} ${pct(row.overall.recallAt1)} ${pct(row.overall.recallAt5)} ${row.overall.mrr.toFixed(3).padStart(6)}   ${languages
      .map((lang) => pct(row.byLanguage[lang]?.recallAt1 ?? 0).padStart(8))
      .join('')}   ${row.queryMs === null ? '     -' : `${String(row.queryMs).padStart(4)}ms`}  ${row.downloadMb === null ? '-' : `${row.downloadMb} MB`}`,
  );
}

mkdirSync(new URL(`../${values.out}/`, import.meta.url), { recursive: true });
writeFileSync(new URL(`../${values.out}/${new Date().toISOString().slice(0, 10)}-${values.dataset}.json`, import.meta.url), `${JSON.stringify({ dataset: values.dataset, queries: queries.length, tools: corpus.tools.length, rows }, null, 2)}\n`);
