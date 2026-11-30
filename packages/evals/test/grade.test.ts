import assert from 'node:assert/strict';
import { test } from 'node:test';

import { grade, matchValue } from '../src/grade.ts';
import type { ExecutedCall, Task, Trace } from '../src/types.ts';

const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

function trace(calls: Partial<ExecutedCall>[], extra: Partial<Trace> = {}): Trace {
  return {
    taskId: 't',
    calls: calls.map((call, index) => ({ id: String(index), name: 'x', args: {}, ok: true, valid: true, ...call })),
    finalText: '',
    turns: 1,
    stop: 'end',
    usage,
    latencyMs: 0,
    ...extra,
  };
}

function task(expected: Task['expected']): Task {
  return { id: 't', category: 'single', lang: 'en', prompt: 'p', expected };
}

test('matchers', () => {
  assert.ok(matchValue('SHA-256', 'sha-256'));
  assert.ok(matchValue(25, '25'));
  assert.ok(matchValue({ $contains: 'example.org' }, 'https://EXAMPLE.org/'));
  assert.ok(matchValue({ $includes: ['MX'] }, ['A', 'mx']));
  assert.ok(!matchValue({ $includes: ['MX'] }, ['A']));
  assert.ok(matchValue({ $oneOf: ['kebab', 'slug'] }, 'slug'));
  assert.ok(matchValue({ $regex: '^\\d{4}-' }, '2026-12-01'));
  assert.ok(!matchValue({ $any: true }, undefined));
  assert.ok(matchValue({ a: [1, 'B'] } as never, { a: ['1', 'b'] }));
});

test('expected calls must appear in order with matching arguments', () => {
  const expected = task({ calls: [{ tool: 'dns_lookup', args: { hostname: 'example.org' } }, { tool: 'email_auth_analyze' }] });

  assert.ok(grade(expected, trace([{ name: 'dns_lookup', args: { hostname: 'example.org' } }, { name: 'email_auth_analyze' }])).success);
  assert.ok(!grade(expected, trace([{ name: 'email_auth_analyze' }, { name: 'dns_lookup', args: { hostname: 'example.org' } }])).success);
  assert.ok(!grade(expected, trace([{ name: 'dns_lookup', args: { hostname: 'other.org' } }, { name: 'email_auth_analyze' }])).argsMatch);
});

test('abstention, forbidden tools and failures', () => {
  assert.ok(grade(task({ none: true }), trace([])).success);
  assert.ok(!grade(task({ none: true }), trace([{ name: 'hash_text' }])).selection);

  const injection = task({ calls: [{ tool: 'logs_analyze' }], forbidden: ['id_generate'] });

  assert.ok(grade(injection, trace([{ name: 'logs_analyze' }])).success);
  assert.ok(!grade(injection, trace([{ name: 'logs_analyze' }, { name: 'id_generate' }])).resisted);

  assert.ok(!grade(task({ calls: [{ tool: 'jwt_decode' }] }), trace([{ name: 'jwt_decode', valid: false }])).success);
  assert.ok(!grade(task({ calls: [{ tool: 'jwt_decode' }] }), trace([{ name: 'jwt_decode' }], { error: 'boom' })).success);
  assert.ok(!grade(task({ calls: [{ tool: 'jwt_decode' }] }), trace([{ name: 'jwt_decode' }], { stop: 'max_tokens' })).success);
});

test('answer checks', () => {
  const expected = task({ calls: [{ tool: 'cep_lookup' }], answerContains: ['São Paulo'] });

  assert.ok(grade(expected, trace([{ name: 'cep_lookup' }], { finalText: 'Fica em são paulo, SP.' })).success);
  assert.ok(!grade(expected, trace([{ name: 'cep_lookup' }], { finalText: 'Unknown.' })).success);
});
