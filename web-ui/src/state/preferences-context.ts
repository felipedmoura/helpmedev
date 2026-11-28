import { createContext, use } from 'react';

import { Theme } from '_enums/Theme';

export const themeStorageKey = 'helpmedev.theme';

export interface PreferencesContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const themesByValue = new Map<string, Theme>(Object.values(Theme).map((theme) => [theme, theme]));

export function readStoredTheme(): Theme {
  return themesByValue.get(localStorage.getItem(themeStorageKey) ?? '') ?? Theme.System;
}

/** `system` leaves the class off so the CSS follows prefers-color-scheme. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;

  root.classList.toggle('light', theme === Theme.Light);
  root.classList.toggle('dark', theme === Theme.Dark);
}

export function usePreferences(): PreferencesContextValue {
  const context = use(PreferencesContext);

  if (!context) {
    throw new Error('usePreferences must be used inside <PreferencesProvider>.');
  }

  return context;
}
