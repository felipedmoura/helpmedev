# 0026. Tool search: relevance ranking by default, optional semantic search in the browser

- Status: Accepted
- Date: 2026-11-30

## Context

The catalog has 140+ tools in four languages. The search required every typed word to appear as a substring of a
tool's name, description, category, id or tags. That is right for keywords ("json minify") and finds nothing for a
question ("turn a long docker run command into a compose file"), which is how people describe a need they cannot name.
We measured instead of guessing (`packages/search-eval`): 228 natural-language queries and 120 keyword queries, in
en/pt/es/fr, each with the tool(s) that answer it, over the real tool texts.

## Measurements

Recall@1 / recall@5, then the median query time and the download of the model:

| Method | Questions R@1 / R@5 | Keywords R@1 / R@5 | Download |
|---|---|---|---|
| Search before this ADR | 0.4% / 0.4% | 90.0% / 100% | – |
| **Shipped search** (strict match, then BM25) | **70.6% / 86.0%** | **96.7% / 100%** | 0 |
| all-MiniLM-L6-v2 (English) | 58.8% / 74.6% | 94.2% / 100% | 24 MB |
| paraphrase-multilingual-MiniLM-L12-v2 | 56.6% / 84.6% | 57.5% / 74.2% | 135 MB |
| multilingual-e5-small | 76.3% / 93.4% | 92.5% / 100% | 135 MB |
| multilingual-e5-small, the browser's pipeline (`e5-ort`) | 77.6% / 93.4% | 92.5% / 100% | 150 MB |
| **Hybrid: BM25 + e5-small, the browser's pipeline (RRF)** | **79.4% / 93.4%** | **95.8% / 100%** | **150 MB** |

Quantized (int8) models, four languages, 10-25 ms per query on a server CPU. The download is the model, its
tokenizer and, for the browser, the 14.8 MB WebAssembly runtime (about 150 MB in all). Three readings matter:

- Ranking by BM25 captures most of the possible gain for free (0.4% to 70.6%), and the English-only or smaller
  models are worse than BM25 outside English.
- The best semantic option adds about **+8.8 points of recall@1 and +7.4 of recall@5 on questions** for 150 MB. On
  keywords it ties recall@5 and loses one query in 120 at recall@1 (96.7% to 95.8%), which is noise, not a gain.
- An earlier comparison against a weaker keyword baseline showed a 14-point gap; improving the baseline first shrank
  it. Measure against the best free option, not the old behavior.

## Decision

- **Default search**: keep the strict match (every term must match: short, precise lists for keywords) but order it by
  BM25 relevance, and when nothing matches strictly, fall back to BM25 over the whole catalog. Words match exactly or
  by prefix (so partial typing works), name matches weigh three times, matches under 25% of the best score are cut.
  It runs in the page, offline, with no download. The implementation is a single pure function
  (`web-ui/src/features/Catalog/bm25.ts`) used by the site and the benchmark.
- **Optional semantic search** (opt-in, off by default, a checkbox under the search field with its size and
  progress): the hybrid of BM25 and `multilingual-e5-small`, fused with reciprocal rank fusion, run in a worker with
  onnxruntime-web (single thread: the page is not cross-origin isolated) and our own tokenize, pool and normalize
  code (`embedder.ts`), shared by the browser and by the script that precomputes vectors, so both produce the same
  numbers. It shows the 12 best tools.
- **The model is served by us**, from `/models/` with the application: the page never contacts Hugging Face or a CDN.
  The image build downloads the pinned revision and refuses any file whose SHA-256 differs from `model.json`
  (`scripts/prepare-models.mjs`); the browser checks size and SHA-256 again before keeping a file in Cache Storage
  (`semantic-search-model`, a name outside the service worker's `helpmedev-` prefix, which it deletes on every
  deploy). `SEMANTIC_SEARCH=false` builds an image without the model and hides the checkbox.
- **The model stays opt-in at install time.** The runtime's `.wasm` is kept out of `assets/` (the "extern wasm" build
  of onnxruntime-web, selected by a resolve condition) and the build fails if any `.wasm` or file over 2 MB would be
  precached by the service worker for every visitor. "Clear stored data" and the "turn off" button remove the cache.
- **Vectors of the tools are precomputed** offline in int8 (294 KB for 142 tools in four languages, loaded only when
  the feature is on) and committed with a hash of the model revision and every tool text; a test fails when a tool's
  text changes without rerunning `packages/search-eval/src/export-vectors.ts`. int8 changed the top answer on 16 of
  228 questions and recall@1 did not drop (177 to 178).
- **CSP**: `script-src` gains `'wasm-unsafe-eval'` (compiling WebAssembly, not JavaScript `eval`). Its only user is the
  model runtime, in a worker from our own origin; the runtime's loader script comes from `/models/ort/`.
- **The benchmark is part of the repository** (`packages/search-eval`, CI runs its tests with no model): datasets
  for both query styles, the previous search frozen as a baseline, and a regression test that the shipped search
  neither loses on keywords nor stops finding questions.

## Consequences

- Questions now find tools without any download, and keyword search is slightly better ordered.
- Semantic search adds WebAssembly to the CSP and about 150 MB to the deployment image, for people who opt in only.
  Every opt-in costs 150 MB of egress from the server: behind Cloudflare, add a cache rule for `/models/*` so the
  edge serves it.
- The vocabulary of the model is 250,000 tokens for 100 languages and is most of its size. Pruning it to our four
  languages could bring the download near 35 MB; that was not attempted and would need its own measurement.
- The datasets are small and written by us: a query style we did not think of is not measured. They are public and
  versioned so they can be extended; new versions must be compared with the old ones.
- BM25 has no notion of synonyms across languages ("senha" and "password"): the semantic option exists for that.
