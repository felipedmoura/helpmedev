import { evaluateRegex, MAX_MATCHES, segmentText } from '_features/Tools/RegexTester/regex';

const run = (pattern: string, flags: string, text: string, replacement: string | null = null) =>
  evaluateRegex({ pattern, flags, text, replacement });

describe('evaluateRegex', () => {
  it('lists every match with positions and named groups', () => {
    const result = run('(?<year>\\d{4})-(\\d{2})', 'g', 'from 2024-01 to 2025-12');

    expect(result).toEqual({
      ok: true,
      truncated: false,
      replaced: null,
      matches: [
        {
          index: 5,
          value: '2024-01',
          groups: [
            { name: 'year', value: '2024' },
            { name: null, value: '01' },
          ],
        },
        {
          index: 16,
          value: '2025-12',
          groups: [
            { name: 'year', value: '2025' },
            { name: null, value: '12' },
          ],
        },
      ],
    });
  });

  it('returns only the first match without the g flag', () => {
    expect(run('a', '', 'aaa')).toMatchObject({ ok: true, matches: [{ index: 0 }] });
  });

  it('ignores parentheses that do not capture', () => {
    const result = run('(?:x)(?=y)y[(](\\()(?<n>z)', '', 'xy((z');

    expect(result).toMatchObject({ ok: true, matches: [{ groups: [{ name: null }, { name: 'n', value: 'z' }] }] });
  });

  it('previews replacements', () => {
    expect(run('(\\w+)@(\\w+)', 'g', 'ada@home bob@work', '$2:$1')).toMatchObject({ replaced: 'home:ada work:bob' });
  });

  it('reports syntax errors', () => {
    expect(run('(', '', 'x')).toMatchObject({ ok: false, error: 'syntax' });
  });

  it('caps the number of matches', () => {
    expect(run('.', 'g', 'x'.repeat(MAX_MATCHES + 5))).toMatchObject({ ok: true, truncated: true });
  });
});

describe('segmentText', () => {
  it('splits text around matches, skipping empty ones', () => {
    const result = run('o|$', 'g', 'foo');

    expect(result.ok && segmentText('foo', result.matches)).toEqual([
      { text: 'f', match: null },
      { text: 'o', match: 0 },
      { text: 'o', match: 1 },
    ]);
  });
});
