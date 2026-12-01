import { hashText } from './hash';

/** The precomputed vectors of every tool (int8, base64) written by packages/search-eval/src/export-vectors.ts. */
export interface ToolVectors {
  model: string;
  revision: string;
  dimensions: number;
  /** int8 values are vector components times this. */
  scale: number;
  /** Hash of what the vectors were computed from; see `corpusHash`. */
  corpusHash: string;
  ids: string[];
  vectors: Record<string, string>;
}

/** The vectors of one language, one Float32Array per tool, in the order of `file.ids`. */
export function decodeLanguage(file: ToolVectors, language: string): Float32Array[] {
  const encoded = file.vectors[language] ?? file.vectors.en;

  if (!encoded) {
    return [];
  }

  const binary = atob(encoded);
  const bytes = new Int8Array(binary.length);

  for (let index = 0; index < binary.length; index++) {
    bytes[index] = (binary.charCodeAt(index) << 24) >> 24;
  }

  return file.ids.map((_, row) =>
    Float32Array.from(
      bytes.subarray(row * file.dimensions, (row + 1) * file.dimensions),
      (value) => value / file.scale,
    ),
  );
}

export { hashText };
