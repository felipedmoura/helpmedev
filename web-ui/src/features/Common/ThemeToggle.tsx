import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Theme } from '_enums/Theme';
import { usePreferences } from '_state/preferences-context';
import { Button } from '_ui';

const order = [Theme.System, Theme.Light, Theme.Dark] as const;
const icons = { [Theme.System]: Monitor, [Theme.Light]: Sun, [Theme.Dark]: Moon };

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, setTheme } = usePreferences();
  const Icon = icons[theme];
  const next = order[(order.indexOf(theme) + 1) % order.length] ?? Theme.System;

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => {
        setTheme(next);
      }}
      aria-label={`${t('theme.label')}: ${t(`theme.${theme}`)}`}
      title={`${t('theme.label')}: ${t(`theme.${theme}`)}`}
    >
      <Icon key={theme} aria-hidden className="animate-pop-in size-4" />
    </Button>
  );
}
