# @helpmedev/search-eval

Retrieval benchmark of the tool search ([ADR 0026](../../docs/adr/0026-tool-search-bm25-and-optional-semantic-search.md)).
It ranks the tools of the catalog for queries in four languages and scores recall@1, recall@5 and MRR, for:

| Method | What it is |
|---|---|
| `site-v0` | The search before the ADR, frozen as a snapshot: every term must appear as a substring. |
| `site` | The search the site ships (`searchTools`): strict match ordered by BM25, BM25 when nothing matches strictly. |
| `bm25` | The BM25 stage alone. |
| `minilm-en`, `e5-small`, `paraphrase-ml` | Embedding models (quantized ONNX through `@huggingface/transformers`), cosine similarity. |
| `e5-ort` | `e5-small` through the browser's pipeline (onnxruntime-web WebAssembly and `web-ui/.../embedder.ts`): what the site runs. |
| `hybrid:<model>` | Reciprocal rank fusion of `bm25` and the model. |
| `fuse:<model>` | The same with the site's search (strict match, then BM25) as the keyword leg. |

## Datasets (`datasets/`)

- `tool-search.v1.jsonl`: 57 needs written as questions, one per language (228 queries).
- `tool-search-keywords.v1.jsonl`: 30 short keyword queries in four languages (120): the style the old search was built
  for. A new search must not make these worse.
- `tool-corpus.json`: the text of every tool per language (what the search sees). Generated from the registry with
  `node ../../web-ui/scripts/export-tool-corpus.mjs`; a web-ui test fails when it is stale.

A new dataset version must be compared against the previous one, never replace it silently.

## Run

Needs Node 22.18+ and a built `@helpmedev/core` (`cd ../core && npm ci && npm run build`).

```bash
npm ci
npm run search                                              # every method on the questions
npm run search -- --dataset tool-search-keywords.v1
npm run search -- --methods site,bm25,e5-small,hybrid:e5-small
```

The first run downloads each model into `.cache/` (git-ignored; 24 MB for MiniLM, 135 MB for the multilingual ones; the browser also needs a 14.8 MB runtime).
The `download` column is the size of what a browser would fetch. Results are written to `results/` (git-ignored).

## Tool vectors for the site

`node src/export-vectors.ts` embeds every tool in every language with the browser's pipeline and writes
`web-ui/src/features/Search/semantic/tool-vectors.json` (int8). Rerun it after changing a tool's name, description or
tags: a web-ui test fails when the file is stale. It needs the model in `.cache/` (run `npm run search` once).

## Tests

`npm test` needs no model: metrics, dataset consistency, and the regression checks on the shipped search (it finds
questions the old one could not, and does not lose on keywords). This is what CI runs.
