import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { AppProviders } from '_app/providers';
import { routes } from '_app/routes';
import { registerIntegrationTranslations } from '_features/Integration';
import { registerToolTranslations } from '_features/Tools/registry';
import { i18n, initI18n } from '_i18n';
import { localeFromPath } from '_i18n/locale-path';
import { registerServiceWorker } from '_utils/service-worker';

import './theme/index.css';

initI18n();
registerServiceWorker();
// A prefixed URL (/pt/...) decides the language; the router then works under that base, so every link keeps it.
const urlLocale = localeFromPath(window.location.pathname);

if (urlLocale) {
  void i18n.changeLanguage(urlLocale);
}

registerToolTranslations(i18n);
registerIntegrationTranslations(i18n);

const router = createBrowserRouter(routes, { basename: urlLocale ? `/${urlLocale}` : undefined });
const root = document.getElementById('root');

if (!root) {
  throw new Error('Missing #root element.');
}

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
