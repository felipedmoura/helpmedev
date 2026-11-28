import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { fallbackLocale, LocaleInfo, locales } from '_enums/Locale';
import { cx } from '_utils/cx';

/** `compact` shows only the icon; the select stays clickable on top of it. */
export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();

  return (
    <label
      title={compact ? t('locale.label') : undefined}
      className="text-ink-muted hover:text-ink hover:bg-paper-sunken focus-within:outline-accent relative inline-flex h-9 items-center gap-1.5 rounded-sm px-2 font-mono text-xs transition-colors focus-within:outline-2 focus-within:outline-offset-2"
    >
      <Languages aria-hidden className="size-4" />
      <span className="sr-only">{t('locale.label')}</span>
      <select
        value={i18n.resolvedLanguage ?? fallbackLocale}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        className={cx(
          'cursor-pointer appearance-none bg-transparent font-semibold focus-visible:outline-none',
          compact && 'absolute inset-0 w-full opacity-0',
        )}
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
