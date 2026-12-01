import { describe, expect, it } from 'vitest';

import { MAX_PRECACHED_BYTES, oversizedPrecache } from './precache-guard';

describe('oversizedPrecache', () => {
  it('accepts ordinary chunks', () => {
    expect(oversizedPrecache([{ path: '/assets/index-abc.js', size: 450_000 }])).toEqual([]);
  });

  it('flags WebAssembly of any size and anything too big', () => {
    expect(
      oversizedPrecache([
        { path: '/assets/ort.wasm', size: 10 },
        { path: '/assets/big.js', size: MAX_PRECACHED_BYTES + 1 },
        { path: '/assets/ok.js', size: MAX_PRECACHED_BYTES },
      ]),
    ).toEqual(['/assets/ort.wasm (10 bytes)', `/assets/big.js (${String(MAX_PRECACHED_BYTES + 1)} bytes)`]);
  });
});
