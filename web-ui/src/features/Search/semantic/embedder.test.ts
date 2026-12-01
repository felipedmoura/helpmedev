import { createEmbedder, dot, type OrtLike, type TokenizerLike } from './embedder';

/** Fake runtime: the "model" returns, for each token, a one-hot-ish vector chosen by its id. */
function fakes() {
  const calls: { ids: bigint[]; mask: bigint[]; dims: readonly number[] }[] = [];
  const ort: OrtLike = {
    Tensor: class {
      constructor(
        readonly type: string,
        readonly data: BigInt64Array,
        readonly dims: readonly number[],
      ) {}
    },
    InferenceSession: {
      create: () =>
        Promise.resolve({
          inputNames: ['input_ids', 'attention_mask'],
          run: (feeds: Record<string, unknown>) => {
            const { data: ids, dims } = feeds.input_ids as { data: BigInt64Array; dims: readonly number[] };
            const { data: mask } = feeds.attention_mask as { data: BigInt64Array };
            const [rows = 0, length = 0] = dims;

            calls.push({ ids: [...ids], mask: [...mask], dims });

            const hidden = new Float32Array(rows * length * 2);

            for (let token = 0; token < rows * length; token++) {
              // id 1 -> (3, 0), id 2 -> (0, 4), padding (id 0) -> garbage that the mask must hide.
              const id = Number(ids[token]);

              hidden[token * 2] = id === 1 ? 3 : id === 0 ? 99 : 0;
              hidden[token * 2 + 1] = id === 2 ? 4 : id === 0 ? 99 : 0;
            }

            return Promise.resolve({ last_hidden_state: { data: hidden, dims: [rows, length, 2] } });
          },
        }),
    },
  };
  const tokenizer: TokenizerLike = {
    encode: (text) => {
      const ids = text.endsWith('one') ? [1] : text.endsWith('two') ? [2] : [1, 2, 1];

      return { ids, attention_mask: ids.map(() => 1) };
    },
  };

  return { ort, tokenizer, calls };
}

describe('createEmbedder', () => {
  it('prefixes, pads with a mask, mean-pools and normalizes', async () => {
    const { ort, tokenizer, calls } = fakes();
    const embedder = await createEmbedder({ ort, tokenizer, model: new Uint8Array() });
    const [one, two, mixed] = await embedder.embed(['one', 'two', 'many'], 'passage');

    expect(embedder.dimensions).toBe(2);
    expect(Array.from(one!)).toEqual([1, 0]);
    expect(Array.from(two!)).toEqual([0, 1]);

    // [1,2,1] mean = (2, 1.33) then normalized: unit length, padding (99) never counted.
    expect(Math.sqrt(dot(mixed!, mixed!))).toBeCloseTo(1, 6);
    expect(mixed![0]).toBeGreaterThan(mixed![1]!);

    // The three texts went in one padded batch of the longest length, with 0 in the mask where padded.
    expect(calls[0]?.dims).toEqual([3, 3]);
    expect(calls[0]?.mask.slice(0, 3)).toEqual([1n, 0n, 0n]);
  });

  it('tells queries and passages apart with the e5 prefix', async () => {
    const seen: string[] = [];
    const { ort, calls } = fakes();
    const tokenizer: TokenizerLike = {
      encode: (text) => {
        seen.push(text);

        return { ids: [1], attention_mask: [1] };
      },
    };
    const embedder = await createEmbedder({ ort, tokenizer, model: new Uint8Array() });

    await embedder.embed(['hello'], 'query');
    await embedder.embed(['hello'], 'passage');

    expect(seen).toEqual(['query: hello', 'passage: hello']);
    expect(calls).toHaveLength(2);
  });

  it('works in batches of eight', async () => {
    const { ort, tokenizer, calls } = fakes();
    const embedder = await createEmbedder({ ort, tokenizer, model: new Uint8Array() });
    const vectors = await embedder.embed(
      Array.from({ length: 19 }, () => 'one'),
      'passage',
    );

    expect(vectors).toHaveLength(19);
    expect(calls.map((call) => call.dims[0])).toEqual([8, 8, 3]);
  });
});
