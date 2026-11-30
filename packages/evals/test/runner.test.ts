import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { Cassette } from '../src/cassette.ts';
import { loadDataset } from '../src/dataset.ts';
import { anthropicProvider } from '../src/providers/anthropic.ts';
import { summarize } from '../src/report.ts';
import { runAll, runTask } from '../src/runner.ts';
import { toolSpecs } from '../src/tools.ts';

const tasks = loadDataset('tool-calling.v1');
const tools = toolSpecs();

/** A Messages API stand-in: the first request calls jwt_decode, the next one answers. */
let requests = 0;
let server: Server;
let baseURL = '';

before(async () => {
  server = createServer((request, response) => {
    let body = '';

    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      requests++;
      const sent = JSON.parse(body) as { messages: { role: string; content: unknown }[]; tools: { name: string }[] };
      const firstTurn = sent.messages.length === 1;
      const prompt = String(sent.messages[0]!.content);
      const token = /\b[\w-]+\.[\w-]+\.[\w-]+\b/u.exec(prompt)?.[0] ?? 'x';

      response.setHeader('content-type', 'application/json');
      response.end(
        JSON.stringify({
          id: `msg_${requests}`,
          type: 'message',
          role: 'assistant',
          model: 'claude-test',
          content: firstTurn
            ? [{ type: 'tool_use', id: 'toolu_1', name: 'jwt_decode', input: { token } }]
            : [{ type: 'text', text: 'The token expires in 2027.' }],
          stop_reason: firstTurn ? 'tool_use' : 'end_turn',
          stop_sequence: null,
          usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 50, cache_creation_input_tokens: 0 },
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

test('a tool loop is executed, graded and priced', async () => {
  const provider = anthropicProvider({ model: 'claude-sonnet-5-5', baseURL, replay: true });
  const task = tasks.find((candidate) => candidate.id === 'jwt-decode')!;
  const result = await runTask(provider, task, tools);

  assert.equal(result.trace.error, undefined);
  assert.equal(result.trace.turns, 2);
  assert.deepEqual(result.trace.calls.map((call) => [call.name, call.ok, call.valid]), [['jwt_decode', true, true]]);
  assert.ok(result.grade.success);
  assert.ok((result.costUsd ?? 0) > 0);
});

test('record then replay gives the same results without the API', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evals-'));
  const path = join(directory, 'cassette.json');
  const selected = tasks.filter((task) => ['jwt-decode', 'sha256', 'none-math'].includes(task.id));

  try {
    const recorder = new Cassette(path, 'record');
    const recorded = await runAll(anthropicProvider({ model: 'claude-sonnet-5-5', baseURL, replay: true, fetch: recorder.fetch }), selected, tools, { concurrency: 1 });

    recorder.save();
    const before = requests;
    const player = new Cassette(path, 'replay');
    const replayed = await runAll(anthropicProvider({ model: 'claude-sonnet-5-5', baseURL, replay: true, fetch: player.fetch }), selected, tools, { concurrency: 2 });

    assert.equal(requests, before, 'replay must not reach the API');

    const meta = { provider: 'p', model: 'claude-sonnet-5-5', dataset: 'd', catalogVersion: '1', date: 'x', toolDefinitionTokens: null };
    const strip = (summary: ReturnType<typeof summarize>) => ({ ...summary, latencyMs: null });

    assert.deepEqual(strip(summarize(replayed.results, meta)), strip(summarize(recorded.results, meta)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the cost ceiling stops new tasks', async () => {
  const provider = anthropicProvider({ model: 'claude-sonnet-5-5', baseURL, replay: true });
  const selected = tasks.filter((task) => task.id.startsWith('jwt') || task.id === 'dist-jwt-not-layers');
  const run = await runAll(provider, selected, tools, { concurrency: 1, maxCostUsd: 0 });

  assert.equal(run.stoppedForCost, true);
  assert.equal(run.results.length, 0);
});
