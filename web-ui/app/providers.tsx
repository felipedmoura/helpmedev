import { useState, type ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';

import { createQueryClient } from '_api/query-client';
import { i18n } from '_i18n';
import { PreferencesProvider } from '_state/preferences';
import { UsageProvider } from '_state/usage';

export function AppProviders({ children, queryClient }: { children: ReactNode; queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? createQueryClient());

  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <PreferencesProvider>
          <UsageProvider>{children}</UsageProvider>
        </PreferencesProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
