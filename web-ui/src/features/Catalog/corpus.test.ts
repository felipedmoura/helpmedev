import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Locale, locales } from '_enums/Locale';
import { tools } from '_features/Tools/registry';
import { commonResources } from '_i18n';

import { buildCorpus, embeddingText } from './corpus';

function categoryNames(): Record<string, Record<Locale, string>> {
  const names: Record<string, Record<Locale, string>> = {};

  for (const locale of locales) {
    for (const [category, value] of Object.entries(commonResources[locale].categories)) {
      (names[category] ??= {} as Record<Locale, string>)[locale] = value.name;
    }
  }

  return names;
}

describe('tool corpus', () => {
  it('is up to date (run: node scripts/export-tool-corpus.mjs)', () => {
    // Vitest runs from web-ui/; under jsdom import.meta.url is not a file: URL.
    const path = resolve(process.cwd(), '../packages/search-eval/datasets/tool-corpus.json');
    const committed: unknown = JSON.parse(readFileSync(path, 'utf8'));

    expect(JSON.parse(JSON.stringify(buildCorpus(tools, categoryNames())))).toEqual(committed);
  });

  it('reads name, description and tags of one language', () => {
    const jwt = buildCorpus(tools, categoryNames()).tools.find((entry) => entry.id === 'jwt-decoder');

    expect(jwt && embeddingText(jwt, Locale.Pt)).toMatch(/^.+\. .+ jwt/u);
  });
});
