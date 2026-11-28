import { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { usePalette } from '_features/Command/palette-context';
import { LocaleSwitcher } from '_features/Common/LocaleSwitcher';
import { ThemeToggle } from '_features/Common/ThemeToggle';
import { Overlay } from '_layout/overlay';
import { Brand, SidebarNav } from '_layout/Sidebar';
import { Button } from '_ui';

/** Top bar for screens below lg; the navigation opens as a drawer. */
export function Header() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { pathname } = useLocation();
  // The drawer counts as open only on the page it was opened from, so navigating closes it.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const menuOpen = openedAt === pathname;

  const close = () => {
    setOpenedAt(null);
  };

  return (
    <header className="bg-paper/90 sticky top-0 z-20 backdrop-blur lg:hidden">
      <div className="flex h-14 items-center gap-1 px-4">
        <Brand />
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={t('palette.trigger')} onClick={palette.open}>
            <Search aria-hidden className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('nav.menu')}
            aria-expanded={menuOpen}
            onClick={() => {
              setOpenedAt(pathname);
            }}
          >
            <Menu aria-hidden className="size-4" />
          </Button>
        </div>
      </div>

      {menuOpen && (
        <Overlay label={t('nav.menu')} onClose={close} placement="left">
          <div className="bg-paper-raised flex h-dvh w-[min(20rem,85vw)] flex-col gap-4 px-3 py-4">
            <div className="flex items-center justify-between px-1">
              <Brand />
              <Button variant="ghost" size="icon" aria-label={t('nav.closeMenu')} onClick={close}>
                <X aria-hidden className="size-4" />
              </Button>
            </div>
            <div className="scroll-clean -mx-1 flex-1 overflow-y-auto px-1">
              <SidebarNav />
            </div>
            <div className="flex items-center justify-between">
              <LocaleSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </Overlay>
      )}
    </header>
  );
}
