/** Pure text utilities used by the "string functions" tools. */

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const wordSegmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

export const graphemes = (text: string): string[] => Array.from(segmenter.segment(text), (part) => part.segment);

export function words(text: string): string[] {
  return Array.from(wordSegmenter.segment(text))
    .filter((part) => part.isWordLike)
    .map((part) => part.segment);
}

export const utf8Length = (text: string): number => new TextEncoder().encode(text).length;

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  lines: number;
  sentences: number;
  paragraphs: number;
  bytes: number;
  readingMinutes: number;
}

export function textStats(text: string): TextStats {
  const wordCount = words(text).length;
  const trimmed = text.trim();

  return {
    characters: graphemes(text).length,
    charactersNoSpaces: graphemes(text.replace(/\s/g, '')).length,
    words: wordCount,
    lines: text === '' ? 0 : text.split(/\r\n|\r|\n/).length,
    sentences: trimmed === '' ? 0 : (trimmed.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) ?? []).length,
    paragraphs: trimmed === '' ? 0 : trimmed.split(/\n\s*\n/).filter((part) => part.trim() !== '').length,
    bytes: utf8Length(text),
    readingMinutes: Math.ceil(wordCount / 200),
  };
}

export interface SortOptions {
  unit: 'lines' | 'words';
  descending: boolean;
  ignoreCase: boolean;
  numeric: boolean;
  unique: boolean;
  locale: string;
}

export function sortText(text: string, options: SortOptions): string {
  const items = options.unit === 'lines' ? text.split(/\r\n|\r|\n/) : text.split(/\s+/).filter(Boolean);
  const collator = new Intl.Collator(options.locale, {
    sensitivity: options.ignoreCase ? 'accent' : 'variant',
    numeric: options.numeric,
  });
  const key = (value: string) => (options.ignoreCase ? value.toLowerCase() : value);
  const seen = new Set<string>();
  const unique = options.unique
    ? items.filter((item) => {
        const id = key(item);

        return seen.has(id) ? false : Boolean(seen.add(id));
      })
    : items;
  const sorted = unique.toSorted((a, b) => collator.compare(a, b));

  if (options.descending) {
    sorted.reverse();
  }

  return sorted.join(options.unit === 'lines' ? '\n' : ' ');
}

export interface WordCount {
  word: string;
  count: number;
}

export function wordOccurrences(
  text: string,
  options: { ignoreCase: boolean; ignoreAccents: boolean; minLength: number },
): WordCount[] {
  const counts = new Map<string, number>();

  for (const raw of words(text)) {
    let word = options.ignoreCase ? raw.toLowerCase() : raw;

    if (options.ignoreAccents) {
      word = word.normalize('NFD').replace(/\p{Diacritic}/gu, '');
    }

    if (word.length >= options.minLength) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return [...counts]
    .map(([word, count]) => ({ word, count }))
    .toSorted((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

/** Occurrences of a literal term (not a regex), optionally whole words only. */
export function countTerm(text: string, term: string, options: { ignoreCase: boolean; wholeWord: boolean }): number {
  if (term === '') {
    return 0;
  }

  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = options.wholeWord ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])` : escaped;

  return (text.match(new RegExp(pattern, options.ignoreCase ? 'giu' : 'gu')) ?? []).length;
}

const htmlEscapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => htmlEscapes[char] ?? char);
}

export interface HtmlOptions {
  mode: 'paragraphs' | 'breaks' | 'plain';
  entities: boolean;
}

export function textToHtml(text: string, options: HtmlOptions): string {
  let html = escapeHtml(text.replace(/\r\n?/g, '\n'));

  if (options.entities) {
    html = html.replace(/[^\x20-\x7e\n]/gu, (char) => `&#${String(char.codePointAt(0))};`);
  }

  switch (options.mode) {
    case 'paragraphs':
      return html
        .split(/\n{2,}/)
        .filter((part) => part.trim() !== '')
        .map((part) => `<p>${part.replace(/\n/g, '<br>\n')}</p>`)
        .join('\n');
    case 'breaks':
      return html.replace(/\n/g, '<br>\n');
    default:
      return html;
  }
}

export interface CutOptions {
  mode: 'first' | 'last' | 'range' | 'before' | 'after';
  amount: number;
  from: number;
  to: number;
  marker: string;
  perLine: boolean;
}

function cutOne(text: string, options: CutOptions): string {
  const chars = graphemes(text);
  const amount = Math.max(0, Math.floor(options.amount));

  switch (options.mode) {
    case 'first':
      return chars.slice(0, amount).join('');
    case 'last':
      return amount === 0 ? '' : chars.slice(-amount).join('');
    case 'range':
      return chars.slice(Math.max(0, options.from - 1), Math.max(0, options.to)).join('');
    case 'before': {
      const index = text.indexOf(options.marker);

      return index < 0 || options.marker === '' ? text : text.slice(0, index);
    }
    default: {
      const index = text.indexOf(options.marker);

      return index < 0 || options.marker === '' ? text : text.slice(index + options.marker.length);
    }
  }
}

export function cutText(text: string, options: CutOptions): string {
  return options.perLine
    ? text
        .split(/\r\n|\r|\n/)
        .map((line) => cutOne(line, options))
        .join('\n')
    : cutOne(text, options);
}

export interface SplitOptions {
  separator: string;
  useRegex: boolean;
  everyN: number;
  mode: 'separator' | 'every';
  trim: boolean;
  removeEmpty: boolean;
}

export type SplitResult = { ok: true; parts: string[] } | { ok: false };

export function splitString(text: string, options: SplitOptions): SplitResult {
  let parts: string[];

  if (options.mode === 'every') {
    const size = Math.max(1, Math.floor(options.everyN));
    const chars = graphemes(text);

    parts = Array.from({ length: Math.ceil(chars.length / size) }, (_, index) =>
      chars.slice(index * size, index * size + size).join(''),
    );
  } else if (options.useRegex) {
    try {
      parts = text.split(new RegExp(options.separator, 'u'));
    } catch {
      return { ok: false };
    }
  } else {
    parts = text.split(options.separator.replace(/\\n/g, '\n').replace(/\\t/g, '\t'));
  }

  if (options.trim) {
    parts = parts.map((part) => part.trim());
  }

  return { ok: true, parts: options.removeEmpty ? parts.filter((part) => part !== '') : parts };
}

export interface CharInfo {
  char: string;
  codePoint: string;
  decimal: number;
  utf8: string;
  utf16: string;
  htmlEntity: string;
  jsEscape: string;
  category: string;
}

const categories: [string, RegExp][] = [
  ['letter', /^\p{L}$/u],
  ['number', /^\p{N}$/u],
  ['punctuation', /^\p{P}$/u],
  ['symbol', /^\p{S}$/u],
  ['mark', /^\p{M}$/u],
  ['space', /^\p{Z}$/u],
  ['control', /^\p{C}$/u],
];

const hex = (value: number, pad = 2): string => value.toString(16).toUpperCase().padStart(pad, '0');

export function charInfo(text: string): CharInfo[] {
  return Array.from(text, (char) => {
    const code = char.codePointAt(0) ?? 0;

    return {
      char,
      codePoint: `U+${hex(code, 4)}`,
      decimal: code,
      utf8: Array.from(new TextEncoder().encode(char), (byte) => hex(byte)).join(' '),
      utf16: Array.from({ length: char.length }, (_, index) => hex(char.charCodeAt(index), 4)).join(' '),
      htmlEntity: `&#${String(code)};`,
      jsEscape: code > 0xffff ? `\\u{${hex(code)}}` : `\\u${hex(code, 4)}`,
      category: categories.find(([, pattern]) => pattern.test(char))?.[0] ?? 'other',
    };
  });
}

export type ReverseMode = 'characters' | 'words' | 'wordLetters' | 'lines';

export function reverseText(text: string, mode: ReverseMode): string {
  switch (mode) {
    case 'words':
      return text
        .split('\n')
        .map((line) => line.split(/(\s+)/).reverse().join(''))
        .join('\n');
    case 'wordLetters':
      return text.replace(/\S+/gu, (word) => graphemes(word).reverse().join(''));
    case 'lines':
      return text.split('\n').reverse().join('\n');
    default:
      return graphemes(text).reverse().join('');
  }
}

export type CaseStyle =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant'
  | 'alternating'
  | 'inverted';

export const caseStyles: readonly CaseStyle[] = [
  'upper',
  'lower',
  'title',
  'sentence',
  'camel',
  'pascal',
  'snake',
  'kebab',
  'constant',
  'alternating',
  'inverted',
];

function wordsOfIdentifier(text: string): string[] {
  return (
    text
      .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
      .match(/[\p{L}\p{N}]+/gu)
      ?.map((word) => word.toLowerCase()) ?? []
  );
}

const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export function convertCase(text: string, style: CaseStyle): string {
  switch (style) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text
        .toLowerCase()
        .replace(/(^|[\s\-_/(])(\p{L})/gu, (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`);
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`);
    case 'camel':
      return wordsOfIdentifier(text)
        .map((word, index) => (index === 0 ? word : capitalize(word)))
        .join('');
    case 'pascal':
      return wordsOfIdentifier(text).map(capitalize).join('');
    case 'snake':
      return wordsOfIdentifier(text).join('_');
    case 'kebab':
      return wordsOfIdentifier(text).join('-');
    case 'constant':
      return wordsOfIdentifier(text).join('_').toUpperCase();
    case 'alternating': {
      let index = 0;

      return Array.from(text.toLowerCase(), (char) =>
        /\p{L}/u.test(char) ? (index++ % 2 === 0 ? char : char.toUpperCase()) : char,
      ).join('');
    }
    default:
      return Array.from(text, (char) => (char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase())).join(
        '',
      );
  }
}

export interface AccentOptions {
  /** Also drop everything that is not a letter, digit or space. */
  removeSpecial: boolean;
}

export function removeAccents(text: string, options: AccentOptions): string {
  const plain = text
    .replace(/ß/g, 'ss')
    .replace(/[æÆ]/g, (char) => (char === 'æ' ? 'ae' : 'AE'))
    .replace(/[øØ]/g, (char) => (char === 'ø' ? 'o' : 'O'))
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

  return options.removeSpecial ? plain.replace(/[^\p{L}\p{N}\s]/gu, '') : plain;
}

export interface NewlineOptions {
  mode: 'remove' | 'replace' | 'insert';
  replacement: string;
  collapse: boolean;
  /** Text to turn into line breaks (insert mode). */
  find: string;
}

export function replaceNewlines(text: string, options: NewlineOptions): string {
  if (options.mode === 'insert') {
    return options.find === '' ? text : text.split(options.find).join('\n');
  }

  const replacement = options.mode === 'remove' ? '' : options.replacement.replace(/\\t/g, '\t');
  const pattern = options.collapse ? /(?:\r\n|\r|\n)+/g : /\r\n|\r|\n/g;

  return text.replace(pattern, () => replacement);
}
