import { integerToWords, numberToWords } from './numberToWords';
import {
  charInfo,
  convertCase,
  countTerm,
  cutText,
  removeAccents,
  replaceNewlines,
  reverseText,
  sortText,
  splitString,
  textStats,
  textToHtml,
  wordOccurrences,
} from './text';

describe('number to words', () => {
  it.each([
    [0n, 'zero'],
    [21n, 'vinte e um'],
    [100n, 'cem'],
    [101n, 'cento e um'],
    [1000n, 'mil'],
    [1100n, 'mil e cem'],
    [1101n, 'mil cento e um'],
    [2500n, 'dois mil e quinhentos'],
    [1_000_000n, 'um milhão'],
    [2_500_000n, 'dois milhões e quinhentos mil'],
    [1_000_001n, 'um milhão e um'],
    [-15n, 'menos quinze'],
  ])('pt %s', (value, expected) => {
    expect(integerToWords(value, 'pt')).toBe(expected);
  });

  it('writes English numbers', () => {
    expect(integerToWords(1234567n, 'en')).toBe(
      'one million two hundred thirty-four thousand five hundred sixty-seven',
    );
    expect(integerToWords(-40n, 'en')).toBe('minus forty');
  });

  it('writes currency amounts', () => {
    expect(numberToWords('1,00', 'pt', 'currency')).toEqual({ ok: true, text: 'um real' });
    expect(numberToWords('1.234,56', 'pt', 'currency')).toEqual({
      ok: true,
      text: 'mil duzentos e trinta e quatro reais e cinquenta e seis centavos',
    });
    expect(numberToWords('0,01', 'pt', 'currency')).toEqual({ ok: true, text: 'um centavo' });
    expect(numberToWords('2000000', 'pt', 'currency')).toEqual({ ok: true, text: 'dois milhões de reais' });
    expect(numberToWords('3.50', 'en', 'currency')).toEqual({ ok: true, text: 'three dollars and fifty cents' });
  });

  it('writes decimals digit by digit and rejects bad input', () => {
    expect(numberToWords('3,14', 'pt', 'number')).toEqual({ ok: true, text: 'três vírgula um quatro' });
    expect(numberToWords('abc', 'pt', 'number')).toEqual({ ok: false, error: 'invalid' });
    expect(numberToWords('1'.repeat(30), 'pt', 'number')).toEqual({ ok: false, error: 'tooBig' });
  });
});

describe('text utilities', () => {
  it('counts statistics by grapheme and UTF-8 byte', () => {
    const stats = textStats('Olá mundo!\n\nSegundo parágrafo. 👍');

    expect(stats).toMatchObject({ words: 4, lines: 3, paragraphs: 2, sentences: 3 });
    expect(stats.characters).toBe(32);
    expect(stats.bytes).toBeGreaterThan(stats.characters);
    expect(textStats('')).toMatchObject({ characters: 0, words: 0, lines: 0, sentences: 0 });
  });

  it('sorts lines and words with locale rules', () => {
    const base = {
      unit: 'lines',
      descending: false,
      ignoreCase: true,
      numeric: true,
      unique: false,
      locale: 'pt',
    } as const;

    expect(sortText('b\nÁgua\na\nz', base)).toBe('a\nÁgua\nb\nz');
    expect(sortText('item10\nitem2', base)).toBe('item2\nitem10');
    expect(sortText('b\nB\na', { ...base, unique: true, descending: true })).toBe('b\na');
    expect(sortText('c a b', { ...base, unit: 'words' })).toBe('a b c');
  });

  it('counts word occurrences', () => {
    const result = wordOccurrences('Casa casa CASA árvore arvore', {
      ignoreCase: true,
      ignoreAccents: true,
      minLength: 1,
    });

    expect(result).toEqual([
      { word: 'casa', count: 3 },
      { word: 'arvore', count: 2 },
    ]);
    expect(countTerm('ana banana Ana', 'ana', { ignoreCase: true, wholeWord: true })).toBe(2);
    expect(countTerm('ana banana Ana', 'ana', { ignoreCase: false, wholeWord: false })).toBe(2);
    expect(countTerm('a.b', '.', { ignoreCase: false, wholeWord: false })).toBe(1);
  });

  it('converts text to HTML safely', () => {
    expect(textToHtml('a < b\n\nsecond\nline', { mode: 'paragraphs', entities: false })).toBe(
      '<p>a &lt; b</p>\n<p>second<br>\nline</p>',
    );
    expect(textToHtml('ação', { mode: 'plain', entities: true })).toBe('a&#231;&#227;o');
    expect(textToHtml('<script>', { mode: 'breaks', entities: false })).toBe('&lt;script&gt;');
  });

  it('cuts text', () => {
    const base = { amount: 3, from: 2, to: 4, marker: ':', perLine: false } as const;

    expect(cutText('abcdef', { ...base, mode: 'first' })).toBe('abc');
    expect(cutText('abcdef', { ...base, mode: 'last' })).toBe('def');
    expect(cutText('abcdef', { ...base, mode: 'range' })).toBe('bcd');
    expect(cutText('key:value', { ...base, mode: 'before' })).toBe('key');
    expect(cutText('key:value', { ...base, mode: 'after' })).toBe('value');
    expect(cutText('abcdef\nghijkl', { ...base, mode: 'first', perLine: true })).toBe('abc\nghi');
  });

  it('splits strings', () => {
    const base = {
      separator: ',',
      useRegex: false,
      everyN: 2,
      mode: 'separator',
      trim: true,
      removeEmpty: true,
    } as const;

    expect(splitString('a, b,,c', base)).toEqual({ ok: true, parts: ['a', 'b', 'c'] });
    expect(splitString('abcde', { ...base, mode: 'every' })).toEqual({ ok: true, parts: ['ab', 'cd', 'e'] });
    expect(splitString('a1b22c', { ...base, separator: '\\d+', useRegex: true })).toEqual({
      ok: true,
      parts: ['a', 'b', 'c'],
    });
    expect(splitString('a', { ...base, separator: '(', useRegex: true })).toEqual({ ok: false });
  });

  it('describes characters', () => {
    const [info] = charInfo('é');

    expect(info).toMatchObject({
      codePoint: 'U+00E9',
      decimal: 233,
      utf8: 'C3 A9',
      htmlEntity: '&#233;',
      category: 'letter',
    });
    expect(charInfo('😀')[0]).toMatchObject({ codePoint: 'U+1F600', jsEscape: '\\u{1F600}', utf16: 'D83D DE00' });
  });

  it('reverses text', () => {
    expect(reverseText('abc def', 'characters')).toBe('fed cba');
    expect(reverseText('abc def', 'words')).toBe('def abc');
    expect(reverseText('abc def', 'wordLetters')).toBe('cba fed');
    expect(reverseText('a\nb', 'lines')).toBe('b\na');
  });

  it('converts case styles', () => {
    expect(convertCase('hello big WORLD', 'title')).toBe('Hello Big World');
    expect(convertCase('hello. how are you? fine', 'sentence')).toBe('Hello. How are you? Fine');
    expect(convertCase('hello big world', 'camel')).toBe('helloBigWorld');
    expect(convertCase('helloBigWorld', 'snake')).toBe('hello_big_world');
    expect(convertCase('Hello Big World', 'kebab')).toBe('hello-big-world');
    expect(convertCase('hello big', 'constant')).toBe('HELLO_BIG');
    expect(convertCase('hello', 'alternating')).toBe('hElLo');
    expect(convertCase('aBc', 'inverted')).toBe('AbC');
  });

  it('removes accents and replaces new lines', () => {
    expect(removeAccents('Ação, coração & ÇÃO', { removeSpecial: false })).toBe('Acao, coracao & CAO');
    expect(removeAccents('a-b & c!', { removeSpecial: true })).toBe('ab  c');
    expect(replaceNewlines('a\nb\r\n\nc', { mode: 'remove', replacement: '', collapse: false, find: '' })).toBe('abc');
    expect(replaceNewlines('a\nb\n\nc', { mode: 'replace', replacement: ' ', collapse: true, find: '' })).toBe('a b c');
    expect(replaceNewlines('a;b;c', { mode: 'insert', replacement: '', collapse: false, find: ';' })).toBe('a\nb\nc');
  });
});
