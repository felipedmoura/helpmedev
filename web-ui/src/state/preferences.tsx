import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Theme } from '_enums/Theme';
import { applyTheme, PreferencesContext, readStoredTheme, themeStorageKey } from '_state/preferences-context';

/**
 * UI preferences persisted in localStorage (never sent to the server).
 * The language preference is owned by i18next's detector.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState(readStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    localStorage.setItem(themeStorageKey, next);
    setThemeState(next);
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);

  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}
