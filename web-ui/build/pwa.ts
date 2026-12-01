import { readdir, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import type { Plugin } from 'vite';

import { oversizedPrecache } from './precache-guard';
import { buildServiceWorker } from './sw';

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => (entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)])),
  );

  return nested.flat();
}

/** Writes `sw.js` after the build: the shell, every hashed asset and the static icons are precached for offline use. */
export function pwa(): Plugin {
  let outDir = 'dist';

  return {
    name: 'helpmedev:pwa',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      const assets = (await listFiles(join(outDir, 'assets'))).map(
        (file) => `/${relative(outDir, file).split(sep).join('/')}`,
      );

      const offenders = oversizedPrecache(
        await Promise.all(assets.map(async (path) => ({ path, size: (await stat(join(outDir, path))).size }))),
      );

      if (offenders.length > 0) {
        throw new Error(
          `These would be precached for every visitor; keep them out of assets/ (ADR 0026): ${offenders.join(', ')}`,
        );
      }

      await writeFile(
        join(outDir, 'sw.js'),
        buildServiceWorker([
          '/',
          '/index.html',
          '/favicon.svg',
          '/apple-touch-icon.png',
          '/icon-192.png',
          '/icon-512.png',
          '/icon-maskable-192.png',
          '/icon-maskable-512.png',
          '/manifest.webmanifest',
          ...assets,
        ]),
      );
    },
  };
}
