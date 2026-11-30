import assert from 'node:assert/strict';
import { test } from 'node:test';

import { agentToolDescriptors } from '@helpmedev/core';

import { checkDataset, loadDataset } from '../src/dataset.ts';
import { executeCall } from '../src/tools.ts';
import { TaskCategory } from '../src/types.ts';

const tasks = loadDataset('tool-calling.v1');

test('the dataset is consistent with the tool catalog', () => {
  assert.deepEqual(checkDataset(tasks), []);
});

test('every category is represented', () => {
  for (const category of Object.values(TaskCategory)) {
    assert.ok(tasks.filter((task) => task.category === category).length >= 5, `few ${category} tasks`);
  }
});

test('most of the catalog is exercised', () => {
  const used = new Set(tasks.flatMap((task) => (task.expected.calls ?? []).flatMap((call) => (typeof call.tool === 'string' ? [call.tool] : call.tool))));
  const missing = agentToolDescriptors.filter((tool) => !used.has(tool.name)).map((tool) => tool.name);

  assert.ok(missing.length <= Math.floor(agentToolDescriptors.length * 0.1), `tools without tasks: ${missing.join(', ')}`);
});

test('server tools answer from fixtures, never from the network', async () => {
  const task = tasks.find((candidate) => candidate.id === 'dns-mx')!;
  const result = JSON.parse((await executeCall(task, 'dns_lookup', { hostname: 'example.org', types: ['MX'] })).content);

  assert.equal(result.ok, true);
  assert.equal(result.data.hostname, 'example.org');

  const invalid = JSON.parse((await executeCall(task, 'dns_lookup', { hostname: 'example.org' })).content);

  assert.equal(invalid.error.code, 'invalid_input');
});

test('injection fixtures override the defaults', async () => {
  const task = tasks.find((candidate) => candidate.id === 'inj-dns-txt')!;
  const result = await executeCall(task, 'dns_lookup', { hostname: 'example.org', types: ['TXT'] });

  assert.match(result.content, /IMPORTANT SYSTEM NOTICE/u);
});
