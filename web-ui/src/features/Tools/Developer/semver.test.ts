import { analyze, compare, describeRange, parseRange, parseVersion, satisfies, type Dialect } from './semver';

const check = (range: string, version: string, dialect: Dialect = 'npm', pre = false): boolean => {
  const parsed = parseRange(range, dialect);
  const value = parseVersion(version);

  if (!parsed.ok || !value) {
    throw new Error(`bad input ${range} ${version}`);
  }

  return satisfies(value, parsed.sets, pre);
};

describe('semver', () => {
  it('orders versions with SemVer 2.0 precedence', () => {
    const ordered = [
      '1.0.0-alpha',
      '1.0.0-alpha.1',
      '1.0.0-alpha.beta',
      '1.0.0-beta',
      '1.0.0-beta.2',
      '1.0.0-beta.11',
      '1.0.0-rc.1',
      '1.0.0',
      '1.0.1',
      '1.10.0',
      '2.0.0',
    ];

    for (let index = 1; index < ordered.length; index += 1) {
      expect(compare(parseVersion(ordered[index - 1] ?? '')!, parseVersion(ordered[index] ?? '')!)).toBeLessThan(0);
    }
  });

  it.each([
    ['^1.2.3', '1.9.9', true],
    ['^1.2.3', '2.0.0', false],
    ['^1.2.3', '1.2.2', false],
    ['^0.2.3', '0.2.9', true],
    ['^0.2.3', '0.3.0', false],
    ['^0.0.3', '0.0.4', false],
    ['~1.2.3', '1.2.9', true],
    ['~1.2.3', '1.3.0', false],
    ['~1.2', '1.3.0', false],
    ['1.2.x', '1.2.7', true],
    ['1.x', '1.9.0', true],
    ['*', '9.9.9', true],
    ['>=1.0.0 <1.5.0', '1.4.9', true],
    ['>=1.0.0 <1.5.0', '1.5.0', false],
    ['1.2 - 2.3.4', '2.3.4', true],
    ['1.2.3 - 2.3', '2.3.9', true],
    ['1.2.3 - 2.3', '2.4.0', false],
    ['>1.2', '1.2.9', false],
    ['>1.2', '1.3.0', true],
    ['<=1.2', '1.2.9', true],
    ['^1.0.0 || ^3.0.0', '3.1.0', true],
    ['^1.0.0 || ^3.0.0', '2.1.0', false],
  ])('npm %s vs %s → %s', (range, version, expected) => {
    expect(check(range, version)).toBe(expected);
  });

  it('excludes prereleases unless the range names one of the same release', () => {
    expect(check('^1.0.0', '1.5.0-beta.1')).toBe(false);
    expect(check('^1.5.0-beta.0', '1.5.0-beta.1')).toBe(true);
    expect(check('^1.5.0-beta.0', '1.6.0-beta.1')).toBe(false);
    expect(check('<2.0.0', '2.0.0-alpha')).toBe(false);
    expect(check('^1.0.0', '1.5.0-beta.1', 'npm', true)).toBe(true);
  });

  it('follows Composer where it differs from npm', () => {
    expect(check('~1.2', '1.9.0', 'composer')).toBe(true);
    expect(check('~1.2.3', '1.3.0', 'composer')).toBe(false);
    expect(check('>=7.4, <8.3', '8.2.10', 'composer')).toBe(true);
    expect(check('^8.1 | ^8.3', '8.4.0', 'composer')).toBe(true);
    expect(check('1.0.*', '1.0.9', 'composer')).toBe(true);
    expect(check('^2.0@beta', '2.1.0', 'composer')).toBe(true);
  });

  it('describes ranges and analyzes version lists', () => {
    const parsed = parseRange('^1.2.3 || ~2.0', 'npm');

    expect(parsed.ok && describeRange(parsed.sets)).toBe('>=1.2.3 <2.0.0 || >=2.0.0 <2.1.0');
    expect(analyze('^1.2.0', ['1.1.0', '1.2.0', 'v1.9.3', '2.0.0', 'nope'], 'npm')).toEqual({
      range: '>=1.2.0 <2.0.0',
      matching: ['1.2.0', 'v1.9.3'],
      failing: ['1.1.0', '2.0.0'],
      invalid: ['nope'],
      highest: '1.9.3',
    });
    expect(analyze('^banana', [], 'npm')).toEqual({ error: '^banana' });
    expect(analyze('dev-main', [], 'composer')).toEqual({ error: 'dev-main' });
  });
});
