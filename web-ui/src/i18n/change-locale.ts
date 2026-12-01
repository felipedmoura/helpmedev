import type { i18n as I18n } from 'i18next';

import { localeFromPath, localePrefix, pathForLocale } from '_i18n/locale-path';

/**
 * Switches the interface language. Moving to or from a prefixed locale (`/pt`) changes the URL, so the page
 * reloads once under the right router base; other switches stay in the page.
 */
export async function changeLocale(i18n: I18n, locale: string): Promise<void> {
  await i18n.changeLanguage(locale);

  const { pathname, search, hash } = window.location;

  if ((localeFromPath(pathname) ?? '') !== localePrefix(locale).slice(1)) {
    window.location.assign(`${pathForLocale(pathname, locale)}${search}${hash}`);
  }
}
