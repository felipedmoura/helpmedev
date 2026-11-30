import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firstHit, reciprocalRankFusion, score } from '../src/metrics.ts';

test('first hit is 1-based and null when absent', () => {
  assert.equal(firstHit(['a', 'b', 'c'], ['c', 'x']), 3);
  assert.equal(firstHit(['a'], ['z']), null);
  assert.equal(firstHit([], ['z']), null);
});

test('scores recall at 1 and 5 and the mean reciprocal rank', () => {
  const result = score([1, 2, 6, null]);

  assert.equal(result.recallAt1, 0.25);
  assert.equal(result.recallAt5, 0.5);
  assert.equal(result.queries, 4);
  assert.ok(Math.abs(result.mrr - (1 + 1 / 2 + 1 / 6 + 0) / 4) < 1e-12);
  assert.deepEqual(score([]), { recallAt1: 0, recallAt5: 0, mrr: 0, queries: 0 });
});

test('reciprocal rank fusion rewards agreement and keeps ties deterministic', () => {
  assert.deepEqual(reciprocalRankFusion([['a', 'b', 'c'], ['b', 'a', 'd']]), ['a', 'b', 'c', 'd']);
  assert.deepEqual(reciprocalRankFusion([['x'], ['y']]), ['x', 'y']);
  assert.deepEqual(reciprocalRankFusion([[], ['a', 'b']]), ['a', 'b']);
});
