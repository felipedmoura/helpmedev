import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';

import { WebMcpBridge } from '_features/Agents/webmcp/WebMcpBridge';
import { CommandPaletteProvider } from '_features/Command/CommandPalette';
import { Footer } from '_layout/Footer';
import { Header } from '_layout/Header';
import { Container } from '_layout/page';
import { Sidebar } from '_layout/Sidebar';

export function RootLayout({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <CommandPaletteProvider>
      <div className="flex min-h-dvh">
        <a
          href="#main"
          className="bg-accent text-on-accent sr-only z-50 rounded-sm px-3 py-2 font-mono text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t('app.skipToContent')}
        </a>
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main id="main" className="flex-1">
            <Container>
              <div key={pathname} className="animate-page">
                {children ?? <Outlet />}
              </div>
            </Container>
          </main>
          <Footer />
        </div>
        <ScrollRestoration />
        <WebMcpBridge />
      </div>
    </CommandPaletteProvider>
  );
}
