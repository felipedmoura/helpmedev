export enum Locale {
  En = 'en',
  Pt = 'pt',
  Es = 'es',
  Fr = 'fr',
}

export const fallbackLocale = Locale.En;

export const locales = Object.values(Locale);

/**
 * Language names are shown in their own language, so they are not translated. `flag` is a regional-indicator emoji used only
 * to make something recognizable at a glance (for example the language of a GitHub issue); it never replaces the name.
 */
export const LocaleInfo: Record<Locale, { nativeName: string; flag: string }> = {
  [Locale.En]: { nativeName: 'English', flag: '🇺🇸' },
  [Locale.Pt]: { nativeName: 'Português', flag: '🇧🇷' },
  [Locale.Es]: { nativeName: 'Español', flag: '🇪🇸' },
  [Locale.Fr]: { nativeName: 'Français', flag: '🇫🇷' },
};
