import { cleanText, findSpecialChars, hiddenTagText, segments } from './invisible';

describe('invisible characters', () => {
  it('finds zero-width, odd spaces, bidi and control characters with their positions', () => {
    const text = 'a​b c‮d\u0007e﻿\tok\n';
    const found = findSpecialChars(text);

    expect(found.map((item) => [item.index, item.category, item.name])).toEqual([
      [1, 'zeroWidth', 'ZERO WIDTH SPACE'],
      [3, 'space', 'NO-BREAK SPACE'],
      [5, 'bidi', 'RIGHT-TO-LEFT OVERRIDE'],
      [7, 'control', 'U+0007'],
      [9, 'zeroWidth', 'ZERO WIDTH NO-BREAK SPACE (BOM)'],
    ]);
  });

  it('flags look-alike letters only inside Latin words', () => {
    const found = findSpecialChars('pаypal привет Ροlice');

    expect(found.map((item) => [item.char, item.looksLike])).toEqual([
      ['а', 'a'],
      ['Ρ', 'P'],
      ['ο', 'o'],
    ]);
  });

  it('finds Unicode tag characters and decodes the ASCII hidden in them', () => {
    const hidden = Array.from('hi!', (char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join('');
    const text = `ok${hidden}.${String.fromCodePoint(0xe0001)}end${hidden}`;

    expect(findSpecialChars(`ok${hidden}`).map((item) => [item.category, item.name])).toEqual([
      ['tag', 'TAG "h"'],
      ['tag', 'TAG "i"'],
      ['tag', 'TAG "!"'],
    ]);
    expect(findSpecialChars(`a${String.fromCodePoint(0xe0001)}`)[0]?.name).toBe('LANGUAGE TAG');
    expect(hiddenTagText(text)).toEqual(['hi!', 'hi!']);
    expect(hiddenTagText('plain')).toEqual([]);
    expect(cleanText(text, { homoglyphs: false })).toBe('ok.end');
  });

  it('cleans text, keeping line breaks and optionally fixing homoglyphs', () => {
    const text = 'he​llo wоrld end‮';

    expect(cleanText(text, { homoglyphs: true })).toBe('hello world\nend');
    expect(cleanText(text, { homoglyphs: false })).toBe('hello wоrld\nend');
    expect(cleanText('plain', { homoglyphs: true })).toBe('plain');
  });

  it('handles characters outside the BMP and splits text for rendering', () => {
    const text = '😀​😀';
    const found = findSpecialChars(text);

    expect(found[0]?.index).toBe(2);
    expect(segments(text, found).map((part) => [part.text, part.special?.category])).toEqual([
      ['😀', undefined],
      ['​', 'zeroWidth'],
      ['😀', undefined],
    ]);
  });
});
