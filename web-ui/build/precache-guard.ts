/** Biggest file the service worker may precache for every visitor (the largest app chunk is under 0.5 MB). */
export const MAX_PRECACHED_BYTES = 2_000_000;

/**
 * The smart search model must stay opt-in (ADR 0026): nothing big, and no WebAssembly binary, may be installed for
 * every visitor. Returns what breaks the rule, so the build can fail with a clear message.
 */
export function oversizedPrecache(assets: readonly { path: string; size: number }[]): string[] {
  return assets
    .filter((asset) => asset.path.endsWith('.wasm') || asset.size > MAX_PRECACHED_BYTES)
    .map((asset) => `${asset.path} (${String(asset.size)} bytes)`);
}
