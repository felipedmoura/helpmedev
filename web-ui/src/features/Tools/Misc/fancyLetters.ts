/** Unicode "styled alphabet" generators: each style maps A–Z, a–z (and sometimes 0–9) to other code points. */
type Range = readonly [upper: number, lower: number, digit?: number];

const mathStyles = {
  bold: [0x1d400, 0x1d41a, 0x1d7ce],
  italic: [0x1d434, 0x1d44e],
  boldItalic: [0x1d468, 0x1d482],
  script: [0x1d49c, 0x1d4b6],
  boldScript: [0x1d4d0, 0x1d4ea],
  fraktur: [0x1d504, 0x1d51e],
  boldFraktur: [0x1d56c, 0x1d586],
  doubleStruck: [0x1d538, 0x1d552, 0x1d7d8],
  sans: [0x1d5a0, 0x1d5ba, 0x1d7e2],
  sansBold: [0x1d5d4, 0x1d5ee, 0x1d7ec],
  sansItalic: [0x1d608, 0x1d622],
  sansBoldItalic: [0x1d63c, 0x1d656],
  monospace: [0x1d670, 0x1d68a, 0x1d7f6],
  circled: [0x24b6, 0x24d0],
  squared: [0x1f130, 0x1f130],
  negativeCircled: [0x1f150, 0x1f150],
  negativeSquared: [0x1f170, 0x1f170],
  fullwidth: [0xff21, 0xff41, 0xff10],
} as const satisfies Record<string, Range>;

type MathStyle = keyof typeof mathStyles;

/** Holes in the math alphanumeric block that live elsewhere in Unicode. */
const exceptions: Partial<Record<MathStyle, Record<string, string>>> = {
  italic: { h: 'ℎ' },
  script: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' },
  fraktur: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' },
  doubleStruck: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
};

const smallCaps = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ';
const superscript: Record<string, string> = {
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};
const flipped: Record<string, string> = {
  a: 'ɐ',
  b: 'q',
  c: 'ɔ',
  d: 'p',
  e: 'ǝ',
  f: 'ɟ',
  g: 'ƃ',
  h: 'ɥ',
  i: 'ᴉ',
  j: 'ɾ',
  k: 'ʞ',
  l: 'l',
  m: 'ɯ',
  n: 'u',
  o: 'o',
  p: 'd',
  q: 'b',
  r: 'ɹ',
  s: 's',
  t: 'ʇ',
  u: 'n',
  v: 'ʌ',
  w: 'ʍ',
  x: 'x',
  y: 'ʎ',
  z: 'z',
  '1': 'Ɩ',
  '2': 'ᄅ',
  '3': 'Ɛ',
  '4': 'ㄣ',
  '5': 'ϛ',
  '6': '9',
  '7': 'ㄥ',
  '8': '8',
  '9': '6',
  '0': '0',
  '.': '˙',
  ',': "'",
  '?': '¿',
  '!': '¡',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '<': '>',
  '>': '<',
  _: '‾',
};

function mapMath(text: string, style: MathStyle): string {
  const [upper, lower, digit] = mathStyles[style] as Range;

  return Array.from(text, (char) => {
    const exception = exceptions[style]?.[char];

    if (exception) {
      return exception;
    }

    const code = char.codePointAt(0) ?? 0;

    if (code >= 65 && code <= 90) {
      return String.fromCodePoint(upper + code - 65);
    }

    if (code >= 97 && code <= 122) {
      return String.fromCodePoint(lower + code - 97);
    }

    if (digit !== undefined && code >= 48 && code <= 57) {
      return String.fromCodePoint(digit + code - 48);
    }

    return char;
  }).join('');
}

/** Combining marks that decorate every character (they ride on the previous glyph). */
export const decorations = {
  underline: '̲',
  doubleUnderline: '̳',
  strikethrough: '̶',
  slash: '̸',
  overline: '̅',
  dotted: '̇',
  wavy: '̃',
  bubble: '⃝',
} as const;

export type Decoration = keyof typeof decorations;

export function decorate(text: string, decoration: Decoration): string {
  return Array.from(text, (char) => (char.trim() === '' ? char : `${char}${decorations[decoration]}`)).join('');
}

export const letterStyles = [
  ...(Object.keys(mathStyles) as MathStyle[]),
  'smallCaps',
  'superscript',
  'upsideDown',
  'mirror',
] as const;

export type LetterStyle = (typeof letterStyles)[number];

const mirrorPairs: Record<string, string> = {
  b: 'd',
  d: 'b',
  p: 'q',
  q: 'p',
  '(': ')',
  ')': '(',
  '<': '>',
  '>': '<',
  '/': '\\',
  '\\': '/',
};

export function styleText(text: string, style: LetterStyle): string {
  switch (style) {
    case 'smallCaps':
      return Array.from(text.toLowerCase(), (char) => {
        const index = char.charCodeAt(0) - 97;

        return index >= 0 && index < 26 ? smallCaps.charAt(index) || char : char;
      }).join('');
    case 'superscript':
      return Array.from(text.toLowerCase(), (char) => superscript[char] ?? char).join('');
    case 'upsideDown':
      return Array.from(text.toLowerCase(), (char) => flipped[char] ?? char)
        .reverse()
        .join('');
    case 'mirror':
      return Array.from(text, (char) => mirrorPairs[char] ?? char)
        .reverse()
        .join('');
    default:
      return mapMath(text, style);
  }
}
