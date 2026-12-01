import { readFileSync } from 'node:fs';

import { embeddingText, type CorpusEntry } from '@helpmedev/core';
import { Tokenizer } from '@huggingface/tokenizers';
import * as ort from 'onnxruntime-web';

import { createEmbedder, dot, type Embedder } from '../../../web-ui/src/features/Search/semantic/embedder.ts';
import { cacheDirectory, type DenseRanker } from './dense.ts';
import type { Corpus } from './lexical.ts';

const directory = `${cacheDirectory}Xenova/multilingual-e5-small/`;

/** The same runtime the browser uses (onnxruntime-web's WebAssembly backend) and the hand-rolled e5 pipeline. */
export async function loadEmbedder(): Promise<Embedder> {
  const tokenizer = new Tokenizer(
    JSON.parse(readFileSync(`${directory}tokenizer.json`, 'utf8')) as object,
    JSON.parse(readFileSync(`${directory}tokenizer_config.json`, 'utf8')) as object,
  );

  return createEmbedder({
    ort: ort as never,
    tokenizer: tokenizer as never,
    model: new Uint8Array(readFileSync(`${directory}onnx/model_quantized.onnx`)),
  });
}

export async function ortRanker(corpus: Corpus): Promise<DenseRanker> {
  const started = performance.now();
  const embedder = await loadEmbedder();
  const vectors = new Map<string, Float32Array[]>();
  const queryMs: number[] = [];
  let setupMs = performance.now() - started;

  const ranker: DenseRanker = {
    id: 'e5-ort',
    get setupMs() {
      return setupMs;
    },
    queryMs,
    async prepare(lang) {
      if (!vectors.has(lang)) {
        const t0 = performance.now();

        vectors.set(lang, await embedder.embed(corpus.tools.map((tool) => embeddingText(tool as unknown as CorpusEntry, lang as never)), 'passage'));
        setupMs += performance.now() - t0;
      }
    },
    async rank(query, lang) {
      await ranker.prepare?.(lang);
      const t0 = performance.now();
      const [vector] = await embedder.embed([query], 'query');

      queryMs.push(performance.now() - t0);

      return corpus.tools
        .map((tool, index) => ({ id: tool.id, score: dot(vector!, vectors.get(lang)![index]!) }))
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
        .map((entry) => entry.id);
    },
    downloadBytes: () => 0,
  };

  return ranker;
}
