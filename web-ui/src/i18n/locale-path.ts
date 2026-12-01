import { Locale } from '_enums/Locale';

/**
 * Locales that get their own URL prefix (`/pt/tools/...`) so search engines can index them separately
 * (ADR 0030). English is the unprefixed default; Spanish and French stay a client-side preference for now.
 */
export const prefixedLocales: readonly string[] = [Locale.Pt];

export function localePrefix(locale: string): string {
  return prefixedLocales.includes(locale) ? `/${locale}` : '';
}

/** The locale a path asks for (`/pt`, `/pt/tools/x`), or undefined for the unprefixed default. */
export function localeFromPath(pathname: string): string | undefined {
  return prefixedLocales.find((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`));
}

export function stripLocalePrefix(pathname: string): string {
  const locale = localeFromPath(pathname);

  return locale ? pathname.slice(locale.length + 1) || '/' : pathname;
}

/** The same page in another locale: `/tools/x` ⇄ `/pt/tools/x`, `/` ⇄ `/pt`. */
export function pathForLocale(pathname: string, locale: string): string {
  const path = stripLocalePrefix(pathname);
  const prefix = localePrefix(locale);

  return path === '/' ? prefix || '/' : `${prefix}${path}`;
}
