import type { Locale } from '_enums/Locale';
import { locales } from '_enums/Locale';
import { embeddingText } from '_features/Catalog/corpus';
import { buildCorpus } from '_features/Catalog/corpus';
import { tools } from '_features/Tools/registry';
import { commonResources } from '_i18n';
import { defaultSearchSettings, parseSearchSettings } from '_state/search';

import { dot } from './embedder';
import { rankByVectors, reciprocalRankFusion } from './fusion';
import { corpusHash, hashText } from './hash';
import { downloadMegabytes, modelDownloads, semanticModel } from './model';
import vectorsFile from './tool-vectors.json';
import { decodeLanguage, type ToolVectors } from './vectors';

const file = vectorsFile as unknown as ToolVectors;

function categoryNames(): Record<string, Record<Locale, string>> {
  const names: Record<string, Record<Locale, string>> = {};

  for (const locale of locales) {
    for (const [category, value] of Object.entries(commonResources[locale].categories)) {
      (names[category] ??= {} as Record<Locale, string>)[locale] = value.name;
    }
  }

  return names;
}

describe('fusion and ranking', () => {
  it('fuses rankings by agreement, deterministically', () => {
    expect(
      reciprocalRankFusion([
        ['a', 'b', 'c'],
        ['b', 'a', 'd'],
      ]),
    ).toEqual(['a', 'b', 'c', 'd']);
    expect(reciprocalRankFusion([[], ['x', 'y']])).toEqual(['x', 'y']);
  });

  it('orders ids by dot product, ties by id', () => {
    expect(
      rankByVectors(
        [1, 0],
        [
          [0, 1],
          [1, 0],
          [0.5, 0.5],
        ],
        ['c', 'a', 'b'],
      ),
    ).toEqual(['a', 'b', 'c']);
    expect(rankByVectors([1], [[1], [1]], ['b', 'a'])).toEqual(['a', 'b']);
  });

  it('hashes text stably and sensitively', () => {
    expect(hashText('abc')).toBe(hashText('abc'));
    expect(hashText('abc')).not.toBe(hashText('abd'));
    expect(hashText('abc')).toHaveLength(14);
  });
});

describe('model description', () => {
  it('sums to the advertised size and only points at this site', () => {
    const total = modelDownloads.reduce((sum, { file: item }) => sum + item.size, 0);

    expect(total).toBe(semanticModel.totalBytes);
    expect(downloadMegabytes()).toBeGreaterThan(100);
    expect(downloadMegabytes()).toBeLessThan(200);

    for (const { url, file: item } of modelDownloads) {
      expect(url).toMatch(/^\/models\//u);
      expect(item.sha256).toMatch(/^[0-9a-f]{64}$/u);
    }
  });

  it('pins an exact revision', () => {
    expect(semanticModel.revision).toMatch(/^[0-9a-f]{40}$/u);
  });
});

describe('tool vectors', () => {
  const corpus = buildCorpus(tools, categoryNames());

  it('are up to date with the tool texts (run: node src/export-vectors.ts in packages/search-eval)', () => {
    const texts = Object.fromEntries(
      locales.map((locale) => [locale, corpus.tools.map((entry) => embeddingText(entry, locale))]),
    );

    expect(file.ids).toEqual(corpus.tools.map((entry) => entry.id));
    expect(file.revision).toBe(semanticModel.revision);
    expect(file.corpusHash).toBe(corpusHash(semanticModel.revision, file.ids, texts));
  });

  it('decode to unit vectors in every language', () => {
    for (const locale of locales) {
      const decoded = decodeLanguage(file, locale);

      expect(decoded).toHaveLength(file.ids.length);
      expect(decoded[0]).toHaveLength(file.dimensions);

      // int8 rounding keeps the norm within a percent of 1.
      expect(Math.abs(Math.sqrt(dot(decoded[0]!, decoded[0]!)) - 1)).toBeLessThan(0.02);
    }
  });

  it('keep a tool closest to itself', () => {
    const decoded = decodeLanguage(file, 'pt');
    const jwt = file.ids.indexOf('jwt-decoder');

    expect(rankByVectors(decoded[jwt]!, decoded, file.ids)[0]).toBe('jwt-decoder');
  });
});

describe('search settings', () => {
  it('default to keyword search and ignore bad stored data', () => {
    expect(defaultSearchSettings.semantic).toBe(false);
    expect(parseSearchSettings(null)).toEqual(defaultSearchSettings);
    expect(parseSearchSettings('not json')).toEqual(defaultSearchSettings);
    expect(parseSearchSettings('{"semantic":"yes"}')).toEqual(defaultSearchSettings);
    expect(parseSearchSettings('{"semantic":true}')).toEqual({ semantic: true });
  });
});
