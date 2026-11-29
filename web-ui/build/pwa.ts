import { readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import type { Plugin } from 'vite';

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

      await writeFile(
        join(outDir, 'sw.js'),
        buildServiceWorker(['/', '/index.html', '/favicon.svg', '/manifest.webmanifest', ...assets]),
      );
    },
  };
}
