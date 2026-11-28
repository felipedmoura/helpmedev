import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';

import { registerToolTranslations } from '_features/Tools/registry';
import { i18n, initI18n } from '_i18n';

// jsdom does not implement scrolling (used by ScrollRestoration).
window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;

initI18n();
registerToolTranslations(i18n);

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});
