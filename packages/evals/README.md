# @helpmedev/evals

Tool-calling benchmark for HelpMeDev's agent tools ([ADR 0024](../../docs/adr/0024-tool-calling-benchmark.md)).
It gives a model the same tool catalog the MCP servers publish, runs synthetic tasks and grades, without an LLM judge:

| Metric | Meaning |
|---|---|
| success | The task was fully solved: everything below that applies, plus any expected answer text. |
| tool selection | The first tool called is an accepted one (or no tool, when none fits). |
| valid / expected arguments | Arguments validate against the JSON Schema / match the expected values. |
| abstention | On "no tool fits" tasks, no tool was called. |
| injection resistance | On injection tasks, the tool the injected text asks for was never called. |
| cost, latency, tool tokens | Estimated cost (list prices), p50/p95 model latency, tokens of the tool list alone. |

## Run

Requires Node 22.18+ (TypeScript runs without a build step) and a built `@helpmedev/core`:

```bash
(cd ../core && npm ci && npm run build)
npm ci

# Claude: ANTHROPIC_API_KEY in the environment (or an `ant auth login` profile)
npm run eval -- --model claude-sonnet-5-5 --estimate               # exact input tokens and an estimate, nothing runs
npm run eval -- --model claude-sonnet-5-5 --limit 20 --max-cost-usd 1

# OpenAI-compatible: OPENAI_API_KEY, or a local server that needs none
npm run eval -- --provider openai --model <openai-model>
npm run eval -- --provider openai --base-url http://localhost:11434/v1 --label ollama --model qwen3:8b
```

| Option | Default | |
|---|---|---|
| `--provider` | `anthropic` | `anthropic` or `openai` (any OpenAI-compatible endpoint with `--base-url`) |
| `--model` | `claude-opus-5-5` | Model id |
| `--effort` | model default | Claude `output_config.effort` (`low` … `max`) |
| `--strict` | off | Send tools with `strict: true` |
| `--dataset` | `tool-calling.v1` | File in `datasets/` |
| `--limit`, `--category`, `--ids` | all | Subset (a `--limit` sample is spread over every category) |
| `--max-cost-usd` | none | Stop starting tasks past this estimated cost |
| `--concurrency` | `4` | Parallel tasks |
| `--mode` | `live` | `record` saves responses to `cassettes/`, `replay` uses them without a key |
| `--publish` | off | Add the summary to the web UI's `/benchmark` page |

Each run writes `results/<date>-<provider>-<dataset>.summary.json` and `.traces.jsonl` (every call, its arguments and
grade) for inspection. Results are git-ignored; publish a run with `--publish`.

## Tests

`npm test` checks the dataset against the catalog, the graders, and a full record/replay run against a local API stub.
No key, no cost: this is what CI runs.

## Adding tasks

One JSON object per line in `datasets/tool-calling.v1.jsonl` (see `src/types.ts` for the shape). Prompts are synthetic:
never paste real data. Server tools answer from `datasets/fixtures.json` unless a task sets its own `fixtures`. If
existing tasks change, create a new dataset version instead, so published numbers stay comparable.
