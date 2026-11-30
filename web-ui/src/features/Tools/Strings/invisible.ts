export type SpecialCategory = 'zeroWidth' | 'space' | 'bidi' | 'control' | 'homoglyph' | 'tag';

export interface SpecialChar {
  /** UTF-16 offset in the text. */
  index: number;
  char: string;
  codePoint: number;
  category: SpecialCategory;
  /** Unicode name or a short description, e.g. "ZERO WIDTH SPACE". */
  name: string;
  /** For homoglyphs: the Latin letter it imitates. */
  looksLike?: string;
}

const NAMES: Record<number, string> = {
  0x00a0: 'NO-BREAK SPACE',
  0x00ad: 'SOFT HYPHEN',
  0x061c: 'ARABIC LETTER MARK',
  0x1680: 'OGHAM SPACE MARK',
  0x180e: 'MONGOLIAN VOWEL SEPARATOR',
  0x2000: 'EN QUAD',
  0x2001: 'EM QUAD',
  0x2002: 'EN SPACE',
  0x2003: 'EM SPACE',
  0x2004: 'THREE-PER-EM SPACE',
  0x2005: 'FOUR-PER-EM SPACE',
  0x2006: 'SIX-PER-EM SPACE',
  0x2007: 'FIGURE SPACE',
  0x2008: 'PUNCTUATION SPACE',
  0x2009: 'THIN SPACE',
  0x200a: 'HAIR SPACE',
  0x200b: 'ZERO WIDTH SPACE',
  0x200c: 'ZERO WIDTH NON-JOINER',
  0x200d: 'ZERO WIDTH JOINER',
  0x200e: 'LEFT-TO-RIGHT MARK',
  0x200f: 'RIGHT-TO-LEFT MARK',
  0x2028: 'LINE SEPARATOR',
  0x2029: 'PARAGRAPH SEPARATOR',
  0x202a: 'LEFT-TO-RIGHT EMBEDDING',
  0x202b: 'RIGHT-TO-LEFT EMBEDDING',
  0x202c: 'POP DIRECTIONAL FORMATTING',
  0x202d: 'LEFT-TO-RIGHT OVERRIDE',
  0x202e: 'RIGHT-TO-LEFT OVERRIDE',
  0x202f: 'NARROW NO-BREAK SPACE',
  0x205f: 'MEDIUM MATHEMATICAL SPACE',
  0x2060: 'WORD JOINER',
  0x2066: 'LEFT-TO-RIGHT ISOLATE',
  0x2067: 'RIGHT-TO-LEFT ISOLATE',
  0x2068: 'FIRST STRONG ISOLATE',
  0x2069: 'POP DIRECTIONAL ISOLATE',
  0x3000: 'IDEOGRAPHIC SPACE',
  0xfeff: 'ZERO WIDTH NO-BREAK SPACE (BOM)',
};

const ZERO_WIDTH = new Set([0x00ad, 0x180e, 0x200b, 0x200c, 0x200d, 0x2060, 0xfeff]);
const BIDI = new Set([0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);
const SPACES = new Set([
  0x00a0,
  0x1680,
  0x2028,
  0x2029,
  0x202f,
  0x205f,
  0x3000,
  ...Array.from({ length: 11 }, (_v, i) => 0x2000 + i),
]);

/** Cyrillic and Greek letters that render like Latin ones (the classic look-alike attack and copy-paste bug). */
export const homoglyphs: Readonly<Record<string, string>> = {
  а: 'a',
  в: 'B',
  е: 'e',
  к: 'k',
  м: 'M',
  н: 'H',
  о: 'o',
  р: 'p',
  с: 'c',
  т: 'T',
  у: 'y',
  х: 'x',
  і: 'i',
  ј: 'j',
  ѕ: 's',
  ԁ: 'd',
  ԛ: 'q',
  ԝ: 'w',
  һ: 'h',
  А: 'A',
  В: 'B',
  Е: 'E',
  К: 'K',
  М: 'M',
  Н: 'H',
  О: 'O',
  Р: 'P',
  С: 'C',
  Т: 'T',
  Х: 'X',
  І: 'I',
  Ј: 'J',
  Ѕ: 'S',
  ο: 'o',
  ν: 'v',
  ρ: 'p',
  τ: 't',
  υ: 'u',
  Α: 'A',
  Β: 'B',
  Ε: 'E',
  Ζ: 'Z',
  Η: 'H',
  Ι: 'I',
  Κ: 'K',
  Μ: 'M',
  Ν: 'N',
  Ο: 'O',
  Ρ: 'P',
  Τ: 'T',
  Υ: 'Y',
  Χ: 'X',
};

const LATIN = /[A-Za-z]/;
const WORD = /[\p{L}\p{N}_]/u;

/** A homoglyph only counts inside a word that also has Latin letters, so real Russian or Greek text is not flagged. */
function inLatinWord(text: string, index: number): boolean {
  let start = index;
  let end = index;

  while (start > 0 && WORD.test(text.charAt(start - 1))) {
    start -= 1;
  }
  while (end < text.length - 1 && WORD.test(text.charAt(end + 1))) {
    end += 1;
  }

  return LATIN.test(text.slice(start, end + 1));
}

const hex = (codePoint: number): string => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;

export function findSpecialChars(text: string): SpecialChar[] {
  const found: SpecialChar[] = [];
  let index = 0;

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    let category: SpecialCategory | undefined;

    if (isTag(codePoint)) {
      category = 'tag';
    } else if (ZERO_WIDTH.has(codePoint)) {
      category = 'zeroWidth';
    } else if (BIDI.has(codePoint)) {
      category = 'bidi';
    } else if (SPACES.has(codePoint)) {
      category = 'space';
    } else if (
      (codePoint < 0x20 && char !== '\n' && char !== '\r' && char !== '\t') ||
      (codePoint >= 0x7f && codePoint <= 0x9f)
    ) {
      category = 'control';
    } else if (char in homoglyphs && inLatinWord(text, index)) {
      category = 'homoglyph';
    }

    if (category) {
      found.push({
        index,
        char,
        codePoint,
        category,
        name:
          NAMES[codePoint] ??
          (category === 'homoglyph'
            ? `LOOK-ALIKE ${hex(codePoint)}`
            : category === 'tag'
              ? tagName(codePoint)
              : hex(codePoint)),
        ...(category === 'homoglyph' && { looksLike: homoglyphs[char] }),
      });
    }

    index += char.length;
  }

  return found;
}

/**
 * Unicode tag characters (U+E0000–U+E007F) mirror ASCII but render as nothing. Text hidden this way ("ASCII
 * smuggling") is invisible to people and still read by language models.
 */
function isTag(codePoint: number): boolean {
  return codePoint >= 0xe0000 && codePoint <= 0xe007f;
}

function tagName(codePoint: number): string {
  if (codePoint === 0xe0001) {
    return 'LANGUAGE TAG';
  }

  if (codePoint === 0xe007f) {
    return 'CANCEL TAG';
  }

  const ascii = codePoint - 0xe0000;

  return ascii >= 0x20 && ascii < 0x7f ? `TAG ${JSON.stringify(String.fromCharCode(ascii))}` : hex(codePoint);
}

/** The ASCII text hidden in tag characters, one string per contiguous run (empty when there is none). */
export function hiddenTagText(text: string): string[] {
  const runs: string[] = [];
  let current = '';

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    const ascii = codePoint - 0xe0000;

    if (isTag(codePoint) && ascii >= 0x20 && ascii < 0x7f) {
      current += String.fromCharCode(ascii);
    } else if (!isTag(codePoint) && current) {
      runs.push(current);
      current = '';
    }
  }

  return current ? [...runs, current] : runs;
}

export function codeOf(found: Pick<SpecialChar, 'codePoint'>): string {
  return hex(found.codePoint);
}

/** Removes invisible and directional characters, turns odd spaces into normal ones and, optionally, homoglyphs into Latin. */
export function cleanText(text: string, options: { homoglyphs: boolean }): string {
  const findings = findSpecialChars(text);
  let output = '';
  let last = 0;

  for (const found of findings) {
    output += text.slice(last, found.index);
    last = found.index + found.char.length;

    if (found.category === 'space') {
      output += found.codePoint === 0x2028 || found.codePoint === 0x2029 ? '\n' : ' ';
    } else if (found.category === 'homoglyph') {
      output += options.homoglyphs ? (found.looksLike ?? found.char) : found.char;
    }
  }

  return output + text.slice(last);
}

export interface Segment {
  text: string;
  special?: SpecialChar;
}

/** Splits text into plain runs and special characters, for a highlighted, safe (no HTML) rendering. */
export function segments(text: string, findings: readonly SpecialChar[]): Segment[] {
  const parts: Segment[] = [];
  let last = 0;

  for (const found of findings) {
    if (found.index > last) {
      parts.push({ text: text.slice(last, found.index) });
    }
    parts.push({ text: found.char, special: found });
    last = found.index + found.char.length;
  }

  if (last < text.length) {
    parts.push({ text: text.slice(last) });
  }

  return parts;
}
