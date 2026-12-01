import type { i18n as I18n } from 'i18next';

import { locales } from '_enums/Locale';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const integrationNamespace = 'integration';

export const integrationResources = { en, pt, es, fr } as const;

export function registerIntegrationTranslations(i18n: I18n): void {
  for (const locale of locales) {
    i18n.addResourceBundle(locale, integrationNamespace, integrationResources[locale], true, true);
  }
}
