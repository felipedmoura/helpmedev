/** cyrb53: a small, fast, non-cryptographic 53-bit hash. Used only to notice that tool texts changed. */
export function hashText(text: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;

  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);

    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** What the stored vectors were computed from: the model revision and every tool's text in every language. */
export function corpusHash(revision: string, ids: readonly string[], texts: Record<string, readonly string[]>): string {
  return hashText(JSON.stringify({ revision, ids, texts }));
}
