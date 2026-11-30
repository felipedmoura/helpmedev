import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { bm25, siteSearch, siteSearchV0, type Corpus } from '../src/lexical.ts';
import { firstHit, score } from '../src/metrics.ts';
import type { SearchQuery } from '../src/types.ts';

const read = (name: string): string => readFileSync(new URL(`../datasets/${name}`, import.meta.url), 'utf8');
const corpus = JSON.parse(read('tool-corpus.json')) as Corpus;
const load = (name: string): SearchQuery[] =>
  read(name)
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.startsWith('//'))
    .map((line) => JSON.parse(line) as SearchQuery);

const questions = load('tool-search.v1.jsonl');
const keywords = load('tool-search-keywords.v1.jsonl');
const ids = new Set(corpus.tools.map((tool) => tool.id));

test('datasets only expect tools that exist, in all four languages', () => {
  for (const query of [...questions, ...keywords]) {
    assert.ok(query.expected.every((id) => ids.has(id)), `${query.id}: unknown tool`);
  }

  for (const dataset of [questions, keywords]) {
    const byLanguage = Object.groupBy(dataset, (query) => query.lang);

    assert.deepEqual(Object.keys(byLanguage).sort(), ['en', 'es', 'fr', 'pt']);
    assert.equal(new Set(Object.values(byLanguage).map((list) => list?.length)).size, 1, 'same number of queries per language');
  }

  assert.equal(new Set([...questions, ...keywords].map((query) => query.id)).size, questions.length + keywords.length, 'unique ids');
});

async function evaluate(ranker: ReturnType<typeof siteSearch>, queries: SearchQuery[]) {
  return score(await Promise.all(queries.map(async (query) => firstHit(await ranker.rank(query.query, query.lang), query.expected))));
}

test('the shipped search finds what the old one could not, on questions', async () => {
  const before = await evaluate(siteSearchV0(corpus), questions);
  const after = await evaluate(siteSearch(corpus), questions);

  assert.ok(before.recallAt5 < 0.05, `old search recall@5 ${before.recallAt5}`);
  assert.ok(after.recallAt1 > 0.6, `new search recall@1 ${after.recallAt1}`);
  assert.ok(after.recallAt5 > 0.8, `new search recall@5 ${after.recallAt5}`);
});

test('it does not regress on keyword queries', async () => {
  const before = await evaluate(siteSearchV0(corpus), keywords);
  const after = await evaluate(siteSearch(corpus), keywords);

  assert.ok(after.recallAt1 >= before.recallAt1, `recall@1 ${after.recallAt1} < ${before.recallAt1}`);
  assert.ok(after.recallAt5 >= before.recallAt5, `recall@5 ${after.recallAt5} < ${before.recallAt5}`);
});

test('BM25 alone ranks by relevance and drops unrelated tools', async () => {
  const ranking = await bm25(corpus).rank('hash a password with salt rounds and verify it', 'en');

  assert.equal(ranking[0], 'bcrypt-hash');
  assert.ok(ranking.length < corpus.tools.length);
});
