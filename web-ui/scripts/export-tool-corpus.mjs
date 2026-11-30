// Writes the tool corpus (id, tags, name and description in every language) that the search benchmark and the
// semantic search build read. Run after adding or editing a tool: node scripts/export-tool-corpus.mjs
// (a unit test fails when the committed file is stale).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, '../packages/search-eval/datasets/tool-corpus.json');

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });

try {
  const { tools } = await server.ssrLoadModule('/src/features/Tools/registry.ts');
  const { buildCorpus } = await server.ssrLoadModule('/src/features/Catalog/corpus.ts');
  const categories = {};

  for (const locale of ['en', 'pt', 'es', 'fr']) {
    const messages = JSON.parse(await readFile(join(root, `src/i18n/locales/${locale}.json`), 'utf8'));

    for (const [category, value] of Object.entries(messages.categories)) {
      (categories[category] ??= {})[locale] = value.name;
    }
  }

  await writeFile(target, `${JSON.stringify(buildCorpus(tools, categories), null, 1)}\n`);
  console.log(`wrote ${tools.length} tools to ${target}`);
} finally {
  await server.close();
}
