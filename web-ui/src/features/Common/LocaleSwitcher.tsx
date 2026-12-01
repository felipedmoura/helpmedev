import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { fallbackLocale, LocaleInfo, locales } from '_enums/Locale';
import { changeLocale } from '_i18n/change-locale';
import { Select } from '_ui';

const options = locales.map((locale) => ({ value: locale, label: LocaleInfo[locale].nativeName, lang: locale }));

/** `compact` shows only the icon (collapsed sidebar). The list opens upward: it lives at the bottom of the screen. */
export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const current = locales.find((locale) => locale === i18n.resolvedLanguage) ?? fallbackLocale;

  return (
    <Select
      variant="ghost"
      placement="top"
      icon={Languages}
      hideValue={compact}
      aria-label={t('locale.label')}
      title={compact ? t('locale.label') : undefined}
      value={current}
      options={options}
      onValueChange={(locale) => void changeLocale(i18n, locale)}
    />
  );
}
