import { localeFromPath, localePrefix, pathForLocale, stripLocalePrefix } from '_i18n/locale-path';

describe('locale paths', () => {
  it('reads the locale of a path', () => {
    expect(localeFromPath('/pt')).toBe('pt');
    expect(localeFromPath('/pt/tools/cpf-validator')).toBe('pt');
    expect(localeFromPath('/ptolemy')).toBeUndefined();
    expect(localeFromPath('/tools/x')).toBeUndefined();
  });

  it('prefixes only the locales that have their own URLs', () => {
    expect(localePrefix('pt')).toBe('/pt');
    expect(localePrefix('en')).toBe('');
    expect(localePrefix('es')).toBe('');
  });

  it('moves a page between locales', () => {
    expect(stripLocalePrefix('/pt')).toBe('/');
    expect(stripLocalePrefix('/pt/roadmap')).toBe('/roadmap');
    expect(pathForLocale('/tools/x', 'pt')).toBe('/pt/tools/x');
    expect(pathForLocale('/pt/tools/x', 'en')).toBe('/tools/x');
    expect(pathForLocale('/pt/tools/x', 'fr')).toBe('/tools/x');
    expect(pathForLocale('/', 'pt')).toBe('/pt');
    expect(pathForLocale('/pt', 'en')).toBe('/');
  });
});
