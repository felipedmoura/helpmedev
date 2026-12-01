/**
 * Sentence embeddings with multilingual-e5-small (quantized ONNX) on onnxruntime-web, without a framework: tokenize,
 * run the model, mean-pool over the attention mask, L2-normalize (ADR 0026). Runs in a worker in the browser and
 * in Node for the script that precomputes the vectors of the tools, so both produce the same numbers.
 *
 * e5 models expect a prefix: "query: " for what people type and "passage: " for the documents being searched.
 */
export type InputKind = 'query' | 'passage';

/** The slice of onnxruntime-web used here, so the real runtime (browser worker or Node) is injected. */
export interface OrtLike {
  Tensor: new (type: 'int64', data: BigInt64Array, dims: readonly number[]) => unknown;
  InferenceSession: {
    create(
      model: Uint8Array,
      options?: Record<string, unknown>,
    ): Promise<{
      inputNames: readonly string[];
      run(
        feeds: Record<string, unknown>,
      ): Promise<Record<string, { data: Float32Array | ArrayLike<number>; dims: readonly number[] }>>;
    }>;
  };
}

/** The slice of @huggingface/tokenizers used here. */
export interface TokenizerLike {
  encode(text: string, options?: { add_special_tokens?: boolean }): { ids: number[]; attention_mask: number[] };
}

export interface Embedder {
  /** One normalized vector per text. */
  embed(texts: readonly string[], kind: InputKind): Promise<Float32Array[]>;
  /** Vector length. */
  readonly dimensions: number;
}

/** Longest input, in tokens: the model's limit is 512, tool texts and queries are far shorter. */
const MAX_TOKENS = 256;
const BATCH = 8;

export async function createEmbedder(runtime: {
  ort: OrtLike;
  tokenizer: TokenizerLike;
  model: Uint8Array;
  wasm?: Record<string, unknown>;
}): Promise<Embedder> {
  const { ort, tokenizer } = runtime;
  const session = await ort.InferenceSession.create(runtime.model, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
    ...runtime.wasm,
  });
  let dimensions = 0;

  const run = async (texts: readonly string[]): Promise<Float32Array[]> => {
    const encoded = texts.map((text) => tokenizer.encode(text));
    const length = Math.min(MAX_TOKENS, Math.max(...encoded.map((entry) => entry.ids.length)));
    const ids = new BigInt64Array(texts.length * length);
    const mask = new BigInt64Array(texts.length * length);

    encoded.forEach((entry, row) => {
      for (let column = 0; column < Math.min(length, entry.ids.length); column++) {
        ids[row * length + column] = BigInt(entry.ids[column] ?? 0);
        mask[row * length + column] = BigInt(entry.attention_mask[column] ?? 1);
      }
    });

    const dims = [texts.length, length] as const;
    const feeds: Record<string, unknown> = {
      input_ids: new ort.Tensor('int64', ids, dims),
      attention_mask: new ort.Tensor('int64', mask, dims),
    };

    // Some exports of this family also take token_type_ids; this one does not, but feed it when asked.
    if (session.inputNames.includes('token_type_ids')) {
      feeds.token_type_ids = new ort.Tensor('int64', new BigInt64Array(texts.length * length), dims);
    }

    const output = await session.run(feeds);
    const hidden = output.last_hidden_state ?? Object.values(output)[0];

    if (!hidden) {
      throw new Error('The model returned no hidden states.');
    }

    const [, , size] = hidden.dims as [number, number, number];
    const data = hidden.data as Float32Array;

    dimensions = size;

    return texts.map((_, row) => {
      const vector = new Float32Array(size);
      let tokens = 0;

      for (let column = 0; column < length; column++) {
        if (mask[row * length + column] === 1n) {
          tokens++;

          for (let index = 0; index < size; index++) {
            vector[index] = (vector[index] ?? 0) + (data[(row * length + column) * size + index] ?? 0);
          }
        }
      }

      let norm = 0;

      for (let index = 0; index < size; index++) {
        vector[index] = (vector[index] ?? 0) / Math.max(tokens, 1);
        norm += (vector[index] ?? 0) ** 2;
      }

      norm = Math.sqrt(norm) || 1;

      for (let index = 0; index < size; index++) {
        vector[index] = (vector[index] ?? 0) / norm;
      }

      return vector;
    });
  };

  return {
    get dimensions() {
      return dimensions;
    },
    async embed(texts, kind) {
      const prefixed = texts.map((text) => `${kind}: ${text}`);
      const vectors: Float32Array[] = [];

      for (let start = 0; start < prefixed.length; start += BATCH) {
        vectors.push(...(await run(prefixed.slice(start, start + BATCH))));
      }

      return vectors;
    },
  };
}

export const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let total = 0;

  for (let index = 0; index < a.length; index++) {
    total += (a[index] ?? 0) * (b[index] ?? 0);
  }

  return total;
};
