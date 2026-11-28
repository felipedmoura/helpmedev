import { generateNumbers } from './randomNumbers';
import { decorate, letterStyles, styleText } from './fancyLetters';
import { generateLorem } from './lorem';
import { generatePassword, passwordEntropy, strengthOf } from './password';
import { symbolGroups } from './symbols';

describe('password', () => {
  const base = { length: 16, lowercase: true, uppercase: true, digits: true, symbols: true, avoidAmbiguous: false };

  it('includes every enabled class and honours the length', () => {
    for (let run = 0; run < 50; run++) {
      const password = generatePassword(base);

      expect(password).toHaveLength(16);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/\d/);
      expect(password).toMatch(/[^a-zA-Z0-9]/);
    }
  });

  it('avoids ambiguous characters and handles empty selections', () => {
    for (let run = 0; run < 30; run++) {
      expect(generatePassword({ ...base, avoidAmbiguous: true, symbols: false })).not.toMatch(/[Il1|O0o]/);
    }

    expect(generatePassword({ ...base, lowercase: false, uppercase: false, digits: false, symbols: false })).toBe('');
  });

  it('estimates entropy', () => {
    expect(passwordEntropy({ ...base, uppercase: false, symbols: false, digits: false, length: 10 })).toBe(47);
    expect(strengthOf(30)).toBe('weak');
    expect(strengthOf(60)).toBe('fair');
    expect(strengthOf(80)).toBe('strong');
    expect(strengthOf(120)).toBe('excellent');
  });
});

describe('random numbers', () => {
  it('draws unique integers inside the range', () => {
    const result = generateNumbers({ min: 1, max: 10, count: 10, decimals: 0, unique: true });

    expect(result.ok && [...result.values].map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('reports impossible requests', () => {
    expect(generateNumbers({ min: 1, max: 3, count: 5, decimals: 0, unique: true })).toEqual({
      ok: false,
      error: 'tooMany',
    });
    expect(generateNumbers({ min: 5, max: 1, count: 1, decimals: 0, unique: false })).toEqual({
      ok: false,
      error: 'range',
    });
  });

  it('honours decimals', () => {
    const result = generateNumbers({ min: 0, max: 1, count: 20, decimals: 2, unique: false });

    expect(result.ok && result.values.every((value) => /^[01]\.\d{2}$/.test(value))).toBe(true);
  });
});

describe('lorem ipsum', () => {
  it('generates the requested amount', () => {
    expect(generateLorem({ unit: 'words', count: 5, classicStart: true, html: false })).toBe(
      'lorem ipsum dolor sit amet',
    );
    expect(generateLorem({ unit: 'paragraphs', count: 3, classicStart: true, html: false }).split('\n\n')).toHaveLength(
      3,
    );
    expect(generateLorem({ unit: 'paragraphs', count: 2, classicStart: false, html: true })).toMatch(
      /^<p>.*<\/p>\n<p>.*<\/p>$/s,
    );
    expect(generateLorem({ unit: 'sentences', count: 2, classicStart: true, html: false })).toMatch(
      /^Lorem ipsum dolor sit amet, consectetur adipiscing elit\./,
    );
  });
});

describe('fancy letters', () => {
  it('maps styles', () => {
    expect(styleText('Hello', 'bold')).toBe('𝐇𝐞𝐥𝐥𝐨');
    expect(styleText('Hi', 'script')).toBe('𝓗𝓲'.replace('𝓗𝓲', 'ℋ𝒾'));
    expect(styleText('abc', 'circled')).toBe('ⓐⓑⓒ');
    expect(styleText('ab', 'upsideDown')).toBe('qɐ');
    expect(styleText('abc 1', 'fullwidth')).toBe('ａｂｃ １');
    expect(styleText('é1', 'sans')).toBe('é𝟣');
  });

  it('keeps unknown characters and decorates', () => {
    expect(decorate('ab', 'underline')).toBe('a̲b̲');
    expect(letterStyles.every((style) => styleText('Abc', style).length > 0)).toBe(true);
  });
});

describe('symbols', () => {
  it('has no empty groups', () => {
    Object.values(symbolGroups).forEach((group) => {
      expect(group.split(' ').length).toBeGreaterThan(5);
    });
  });
});
