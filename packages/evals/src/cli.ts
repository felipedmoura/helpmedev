#!/usr/bin/env node
/**
 * Tool-calling benchmark (ADR 0024).
 *
 *   node src/cli.ts --provider anthropic --model claude-sonnet-5-5 --estimate      # count tokens, no model run
 *   node src/cli.ts --provider anthropic --model claude-sonnet-5-5 --limit 20 --max-cost-usd 1
 *   node src/cli.ts --provider openai --base-url http://localhost:11434/v1 --label ollama --model qwen3:8b
 *   node src/cli.ts --mode replay --provider anthropic --model claude-sonnet-5-5   # recorded responses, no key
 *   node src/cli.ts ... --publish   # also add the summary to the web UI's /benchmark page
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { agentCatalogVersion, estimateCost, findModelPrice, formatUsd } from '@helpmedev/core';

import { Cassette, type CassetteMode } from './cassette.ts';
import { checkDataset, loadDataset } from './dataset.ts';
import { anthropicProvider } from './providers/anthropic.ts';
import { openAiCompatibleProvider } from './providers/openai.ts';
import { formatSummary, summarize } from './report.ts';
import { runAll, SYSTEM_PROMPT } from './runner.ts';
import { toolSpecs } from './tools.ts';
import type { Provider, Task } from './types.ts';

const { values } = parseArgs({
  options: {
    provider: { type: 'string', default: 'anthropic' },
    model: { type: 'string' },
    'base-url': { type: 'string' },
    label: { type: 'string' },
    effort: { type: 'string' },
    strict: { type: 'boolean', default: false },
    dataset: { type: 'string', default: 'tool-calling.v1' },
    limit: { type: 'string' },
    category: { type: 'string' },
    ids: { type: 'string' },
    mode: { type: 'string', default: 'live' },
    estimate: { type: 'boolean', default: false },
    'max-cost-usd': { type: 'string' },
    concurrency: { type: 'string', default: '4' },
    out: { type: 'string', default: 'results' },
    quiet: { type: 'boolean', default: false },
    publish: { type: 'boolean', default: false },
  },
});

const mode = values.mode as CassetteMode;

if (!['live', 'record', 'replay'].includes(mode)) {
  fail(`--mode must be live, record or replay (got ${mode})`);
}

const tasks = selectTasks(loadDataset(values.dataset));
const problems = checkDataset(tasks);

if (problems.length > 0) {
  fail(`The dataset has problems:\n  ${problems.join('\n  ')}`);
}

const tools = toolSpecs();
const providerSlug = `${values.provider}-${values.label ?? ''}-${values.model ?? 'default'}-${values.effort ?? ''}${values.strict ? '-strict' : ''}`.replace(/[^a-z0-9.]+/giu, '-');
const cassette = new Cassette(new URL(`../cassettes/${values.dataset}/${providerSlug}.json`, import.meta.url).pathname, mode);
const provider = createProvider();

if (values.estimate) {
  await estimate(provider, tasks);
  process.exit(0);
}

const date = new Date().toISOString();
const toolDefinitionTokens = await countToolTokens(provider);
const { results, stoppedForCost } = await runAll(provider, tasks, tools, {
  concurrency: Number(values.concurrency),
  ...(values['max-cost-usd'] ? { maxCostUsd: Number(values['max-cost-usd']) } : {}),
  onResult: (result, done) => {
    if (!values.quiet) {
      const mark = result.trace.error ? 'ERR ' : result.grade.success ? 'pass' : 'FAIL';
      const called = result.trace.calls.map((call) => call.name).join(' > ') || '(no tool)';

      console.log(`[${String(done).padStart(3)}/${tasks.length}] ${mark} ${result.task.id.padEnd(28)} ${called}${result.trace.error ? `  ${result.trace.error}` : ''}`);
    }
  },
});

cassette.save();

const summary = summarize(results, {
  provider: provider.id,
  model: provider.model,
  dataset: values.dataset,
  catalogVersion: agentCatalogVersion,
  date,
  toolDefinitionTokens,
});

console.log(`\n${formatSummary(summary)}`);

if (stoppedForCost) {
  console.log(`\nStopped early: the cost ceiling of $${values['max-cost-usd']} was reached (${results.length}/${tasks.length} tasks ran).`);
}

if (mode !== 'replay') {
  const directory = new URL(`../${values.out}/`, import.meta.url).pathname;
  const stem = `${date.slice(0, 10)}-${providerSlug}-${values.dataset}`;

  mkdirSync(directory, { recursive: true });
  writeFileSync(`${directory}${stem}.summary.json`, `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(
    `${directory}${stem}.traces.jsonl`,
    results.map((result) => JSON.stringify({ id: result.task.id, grade: result.grade, trace: result.trace, costUsd: result.costUsd })).join('\n') + '\n',
  );
  console.log(`\nWrote ${values.out}/${stem}.summary.json and .traces.jsonl`);

  if (values.publish) {
    if (stoppedForCost || summary.errors > 0) {
      fail('Not published: the run is incomplete (cost ceiling or provider errors).');
    }

    publish(summary);
  }
}

/** Adds the summary to the web UI's published runs (one entry per provider, dataset and day). */
function publish(entry: ReturnType<typeof summarize>): void {
  const path = new URL('../../../web-ui/src/features/Benchmark/results.json', import.meta.url).pathname;
  const runs = JSON.parse(readFileSync(path, 'utf8')) as ReturnType<typeof summarize>[];
  const day = entry.date.slice(0, 10);
  const kept = runs.filter((run) => !(run.provider === entry.provider && run.dataset === entry.dataset && run.date.slice(0, 10) === day));

  writeFileSync(path, `${JSON.stringify([...kept, entry].sort((a, b) => a.date.localeCompare(b.date)), null, 2)}\n`);
  console.log(`Published to web-ui/src/features/Benchmark/results.json (${kept.length + 1} runs).`);
}

function selectTasks(all: Task[]): Task[] {
  const ids = values.ids ? new Set(values.ids.split(',')) : null;
  const selected = all.filter((task) => (!ids || ids.has(task.id)) && (!values.category || task.category === values.category));

  return values.limit ? spread(selected, Number(values.limit)) : selected;
}

/** Takes `count` tasks spread over the dataset, so a small run still covers every category. */
function spread(items: Task[], count: number): Task[] {
  if (count >= items.length) {
    return items;
  }

  return Array.from({ length: count }, (_, index) => items[Math.floor((index * items.length) / count)]!);
}

function createProvider(): Provider {
  const common = { ...(mode === 'live' ? {} : { fetch: cassette.fetch }), replay: mode === 'replay', strict: values.strict };

  if (values.provider === 'anthropic') {
    const effort = values.effort as 'low' | 'medium' | 'high' | 'xhigh' | 'max' | undefined;

    return anthropicProvider({ model: values.model ?? 'claude-opus-5-5', ...(effort ? { effort } : {}), ...common });
  }

  if (values.provider === 'openai') {
    if (!values.model) {
      fail('--model is required for OpenAI-compatible providers');
    }

    return openAiCompatibleProvider({
      model: values.model,
      ...(values['base-url'] ? { baseURL: values['base-url'] } : {}),
      ...(values.label ? { label: values.label } : {}),
      ...common,
    });
  }

  fail(`Unknown provider ${values.provider} (anthropic, openai)`);
}

/** Tokens of the tool list alone: a request with tools minus the same request without them. */
async function countToolTokens(target: Provider): Promise<number | null> {
  if (!target.countTokens) {
    return null;
  }

  try {
    return (await target.countTokens(SYSTEM_PROMPT, tools, 'ping')) - (await target.countTokens(SYSTEM_PROMPT, [], 'ping'));
  } catch {
    return null;
  }
}

/**
 * Cost estimate before spending anything: exact input tokens of every first request (count_tokens is free),
 * then assumptions for the rest, printed next to the number.
 */
async function estimate(target: Provider, selected: readonly Task[]): Promise<void> {
  if (!target.countTokens) {
    fail(`${target.id} cannot count tokens; run a small --limit first and read the reported cost.`);
  }

  const price = findModelPrice(target.model);
  const toolTokens = (await countToolTokens(target)) ?? 0;
  let promptTokens = 0;

  for (const task of selected) {
    promptTokens += (await target.countTokens(SYSTEM_PROMPT, [], task.prompt)) - (await target.countTokens(SYSTEM_PROMPT, [], ''));
  }

  const turnsPerTask = 2.2;
  const outputPerTurn = 350;
  const requests = selected.length * turnsPerTask;
  const usage = {
    // The tool list is cached after the first request; prompts and tool results are paid in full.
    cacheWriteTokens: toolTokens,
    cacheReadTokens: Math.round(toolTokens * (requests - 1)),
    inputTokens: Math.round(promptTokens * turnsPerTask + selected.length * 600),
    outputTokens: Math.round(requests * outputPerTurn),
  };
  const cost = estimateCost(usage, price);

  console.log(
    [
      `Estimate for ${target.id} on ${selected.length} tasks`,
      `  tool definitions: ${toolTokens} tokens (cached after the first request)`,
      `  prompts: ${promptTokens} tokens in total`,
      `  assumed: ${turnsPerTask} requests per task, ${outputPerTurn} output tokens per request (thinking included), 600 tokens of tool results per task`,
      `  estimated cost: ${cost === null ? 'n/a (unknown price)' : formatUsd(cost)}${price ? '' : ''}`,
      '  Use --max-cost-usd to stop a run at a ceiling.',
    ].join('\n'),
  );
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
