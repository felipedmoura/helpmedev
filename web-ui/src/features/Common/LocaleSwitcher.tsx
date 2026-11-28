import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { fallbackLocale, LocaleInfo, locales } from '_enums/Locale';

export function LocaleSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <label className="text-ink-muted hover:text-ink relative inline-flex h-9 items-center gap-1.5 font-mono text-xs">
      <Languages aria-hidden className="size-4" />
      <span className="sr-only">{t('locale.label')}</span>
      <select
        value={i18n.resolvedLanguage ?? fallbackLocale}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        className="cursor-pointer appearance-none bg-transparent font-semibold focus-visible:outline-none"
      >
        {locales.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LocaleInfo[locale].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
