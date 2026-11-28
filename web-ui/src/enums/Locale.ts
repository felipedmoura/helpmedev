export enum Locale {
  En = 'en',
  Pt = 'pt',
  Es = 'es',
  Fr = 'fr',
}

export const fallbackLocale = Locale.En;

export const locales = Object.values(Locale);

/** Language names are shown in their own language, so they are not translated. */
export const LocaleInfo: Record<Locale, { nativeName: string }> = {
  [Locale.En]: { nativeName: 'English' },
  [Locale.Pt]: { nativeName: 'Português' },
  [Locale.Es]: { nativeName: 'Español' },
  [Locale.Fr]: { nativeName: 'Français' },
};
