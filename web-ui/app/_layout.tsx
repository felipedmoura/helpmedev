import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration } from 'react-router';

import { Footer } from '_layout/Footer';
import { Header } from '_layout/Header';
import { Container } from '_layout/page';

export function RootLayout({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="bg-accent text-on-accent sr-only z-30 rounded-sm px-3 py-2 font-mono text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('app.skipToContent')}
      </a>
      <Header />
      <main id="main" className="flex-1">
        <Container>{children ?? <Outlet />}</Container>
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
