import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';

import { registerToolTranslations } from '_features/Tools/registry';
import { i18n, initI18n } from '_i18n';

// Pages render the full tool list in the sidebar, which is slow in jsdom when many workers run at once.
configure({ asyncUtilTimeout: 10_000 });

// jsdom does not implement scrolling (used by ScrollRestoration).
window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
// ...nor canvas drawing (the image generator skips drawing when there is no context).
HTMLCanvasElement.prototype.getContext = () => null;

initI18n();
registerToolTranslations(i18n);

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});
