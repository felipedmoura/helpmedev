/// <reference lib="webworker" />
import { Tokenizer } from '@huggingface/tokenizers';
import * as ort from 'onnxruntime-web/wasm';

import { DownloadError, loadModelFiles } from './download';
import { createEmbedder, type Embedder, type OrtLike } from './embedder';
import { glueUrl, modelFileUrl, runtimeFileUrl, semanticModel } from './model';

/**
 * The only place the model runs: downloads and checks the files, then embeds queries on request. Messages:
 *   in  { type: 'start' }                 → out { type: 'progress', loaded, total }…, { type: 'ready' } | { type: 'error', reason }
 *   in  { type: 'embed', id, text }       → out { type: 'vector', id, vector } | { type: 'failed', id }
 */
export type WorkerRequest = { type: 'start' } | { type: 'embed'; id: number; text: string };
export type WorkerResponse =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'error'; reason: 'unavailable' | 'network' | 'integrity' | 'unsupported' }
  | { type: 'vector'; id: number; vector: Float32Array }
  | { type: 'failed'; id: number };

const post = (message: WorkerResponse, transfer: Transferable[] = []): void => {
  self.postMessage(message, transfer);
};

let embedder: Embedder | null = null;
let starting: Promise<void> | null = null;

async function start(): Promise<void> {
  if (typeof WebAssembly === 'undefined') {
    post({ type: 'error', reason: 'unsupported' });

    return;
  }

  try {
    const files = await loadModelFiles((loaded, total) => {
      post({ type: 'progress', loaded, total });
    });
    const bytes = (path: string): ArrayBuffer => {
      const file = semanticModel.files.find((candidate) => candidate.path === path);
      const found = file && files.get(modelFileUrl(file));

      if (!found) {
        throw new DownloadError('unavailable', `Missing ${path}`);
      }

      return found;
    };
    const text = (path: string): unknown => JSON.parse(new TextDecoder().decode(bytes(path))) as unknown;
    const wasm = semanticModel.runtime.files[0];
    const wasmBytes = wasm && files.get(runtimeFileUrl(wasm));

    if (!wasmBytes) {
      throw new DownloadError('unavailable', 'Missing the WebAssembly runtime.');
    }

    // The binary comes from the verified download, so ORT fetches no .wasm on its own; its small loader script is
    // imported from this site (the "extern wasm" build of onnxruntime-web, see vite.config.ts).
    ort.env.wasm.wasmPaths = { mjs: glueUrl, wasm: runtimeFileUrl(wasm) };
    ort.env.wasm.wasmBinary = new Uint8Array(wasmBytes);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;

    embedder = await createEmbedder({
      ort: ort as unknown as OrtLike,
      tokenizer: new Tokenizer(text('tokenizer.json') as object, text('tokenizer_config.json') as object),
      model: new Uint8Array(bytes('onnx/model_quantized.onnx')),
    });

    post({ type: 'ready' });
  } catch (error) {
    // Visible in the browser's console for whoever debugs a deployment; the page only shows a reason.
    console.error('Smart search could not start:', error);
    post({ type: 'error', reason: error instanceof DownloadError ? error.reason : 'unsupported' });
  }
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;

  if (message.type === 'start') {
    starting ??= start();

    return;
  }

  void (async () => {
    try {
      if (!embedder) {
        throw new Error('The model is not ready.');
      }

      const [vector] = await embedder.embed([message.text], 'query');

      if (!vector) {
        throw new Error('No vector.');
      }

      post({ type: 'vector', id: message.id, vector }, [vector.buffer]);
    } catch {
      post({ type: 'failed', id: message.id });
    }
  })();
});
