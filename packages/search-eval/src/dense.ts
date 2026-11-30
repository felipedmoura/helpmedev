import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { embeddingText, type CorpusEntry } from '@helpmedev/core';
import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

import type { Corpus } from './lexical.ts';
import type { Ranker } from './types.ts';

export interface DenseModel {
  /** Short name used in reports. */
  key: string;
  /** Hugging Face repository (ONNX weights, quantized). */
  repo: string;
  /** Some retrieval models were trained with these prefixes. */
  queryPrefix?: string;
  documentPrefix?: string;
}

export const denseModels: readonly DenseModel[] = [
  { key: 'minilm-en', repo: 'Xenova/all-MiniLM-L6-v2' },
  { key: 'e5-small', repo: 'Xenova/multilingual-e5-small', queryPrefix: 'query: ', documentPrefix: 'passage: ' },
  { key: 'paraphrase-ml', repo: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2' },
];

export const cacheDirectory = new URL('../.cache/', import.meta.url).pathname;

export interface DenseRanker extends Ranker {
  /** Milliseconds to load the model and embed the corpus of every prepared language. */
  readonly setupMs: number;
  readonly queryMs: number[];
  /** Bytes the browser would download: every file the model needed. */
  downloadBytes(): number;
}

export async function denseRanker(model: DenseModel, corpus: Corpus): Promise<DenseRanker> {
  mkdirSync(cacheDirectory, { recursive: true });
  env.cacheDir = cacheDirectory;

  const started = performance.now();
  const extractor: FeatureExtractionPipeline = await pipeline('feature-extraction', model.repo, { dtype: 'q8' });
  const vectors = new Map<string, Float32Array[]>();
  let setupMs = performance.now() - started;
  const queryMs: number[] = [];

  const embed = async (texts: string[]): Promise<Float32Array[]> => {
    const output = await extractor(texts, { pooling: 'mean', normalize: true });
    const [rows, dimensions] = output.dims as [number, number];

    return Array.from({ length: rows }, (_, row) => (output.data as Float32Array).slice(row * dimensions, (row + 1) * dimensions));
  };

  const ranker: DenseRanker = {
    id: model.key,
    get setupMs() {
      return setupMs;
    },
    queryMs,
    async prepare(lang) {
      if (vectors.has(lang)) {
        return;
      }

      const t0 = performance.now();
      const texts = corpus.tools.map((tool) => `${model.documentPrefix ?? ''}${embeddingText(tool as unknown as CorpusEntry, lang as never)}`);
      const all: Float32Array[] = [];

      for (let index = 0; index < texts.length; index += 16) {
        all.push(...(await embed(texts.slice(index, index + 16))));
      }

      vectors.set(lang, all);
      setupMs += performance.now() - t0;
    },
    async rank(query, lang) {
      await ranker.prepare?.(lang);
      const t0 = performance.now();
      const [vector] = await embed([`${model.queryPrefix ?? ''}${query}`]);

      queryMs.push(performance.now() - t0);

      const docs = vectors.get(lang)!;

      return corpus.tools
        .map((tool, index) => ({ id: tool.id, score: dot(vector!, docs[index]!) }))
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
        .map((entry) => entry.id);
    },
    downloadBytes() {
      return directorySize(join(cacheDirectory, ...model.repo.split("/")));
    },
  };

  return ranker;
}

const dot = (a: Float32Array, b: Float32Array): number => a.reduce((total, value, index) => total + value * b[index]!, 0);

/** Size of the files the quantized pipeline used: the quantized weights, the tokenizer and the configs (not the fp32 weights). */
function directorySize(directory: string): number {
  let total = 0;

  const walk = (path: string): void => {
    for (const name of readdirSync(path)) {
      const full = join(path, name);

      if (statSync(full).isDirectory()) {
        walk(full);
      } else {
        total += statSync(full).size;
      }
    }
  };

  walk(directory);

  return total;
}
