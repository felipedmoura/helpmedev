import i18next, { type Resource } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { fallbackLocale, locales } from '_enums/Locale';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const defaultNamespace = 'common';

export const localeStorageKey = 'helpmedev.locale';

export const commonResources = { en, pt, es, fr } satisfies Record<(typeof locales)[number], typeof en>;

export const i18n = i18next.createInstance();

/**
 * Initializes i18next synchronously with the shared ("common") bundle. Tool
 * bundles are added by the tool registry (see registerToolTranslations).
 */
export function initI18n(): typeof i18n {
  if (i18n.isInitialized) {
    return i18n;
  }

  const resources: Resource = Object.fromEntries(
    Object.entries(commonResources).map(([locale, messages]) => [locale, { [defaultNamespace]: messages }]),
  );

  void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources,
      initAsync: false,
      supportedLngs: locales,
      nonExplicitSupportedLngs: true,
      load: 'languageOnly',
      fallbackLng: fallbackLocale,
      defaultNS: defaultNamespace,
      ns: [defaultNamespace],
      interpolation: { escapeValue: false },
      detection: {
        order: ['localStorage', 'navigator'],
        caches: ['localStorage'],
        lookupLocalStorage: localeStorageKey,
      },
    });

  const syncDocumentLanguage = (language: string) => {
    document.documentElement.lang = language;
  };
  syncDocumentLanguage(i18n.resolvedLanguage ?? fallbackLocale);
  i18n.on('languageChanged', syncDocumentLanguage);

  return i18n;
}
