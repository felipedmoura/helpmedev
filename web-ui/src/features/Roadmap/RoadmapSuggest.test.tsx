import { screen, waitFor } from '@testing-library/react';

import type * as Config from '_config';
import { i18n } from '_i18n';
import { mockApi, renderApp } from '_test/render';

vi.mock('_config', async (importOriginal) => ({
  ...(await importOriginal<typeof Config>()),
  repositoryUrl: 'https://github.com/acme/helpmedev',
}));

describe('suggest an idea', () => {
  it.each([
    ['en', '🇺🇸', 'English'],
    ['pt', '🇧🇷', 'Português'],
    ['es', '🇪🇸', 'Español'],
    ['fr', '🇫🇷', 'Français'],
  ])('opens an issue marked with the flag and language of the visitor (%s)', async (code, flag, name) => {
    mockApi((url) => (url.endsWith('/api/v1/roadmap') ? { status: 200, body: { data: [] } } : undefined));
    await i18n.changeLanguage(code);
    renderApp('/roadmap');

    const href = await waitFor(() => {
      const found = screen
        .getAllByRole('link')
        .find((element) => element.getAttribute('href')?.includes('/issues/new'));

      if (!found) {
        throw new Error('The suggestion link is not rendered yet.');
      }

      return found.getAttribute('href') ?? '';
    });
    const url = new URL(href);

    expect(url.origin + url.pathname).toBe('https://github.com/acme/helpmedev/issues/new');
    expect(url.searchParams.get('labels')).toBe(`idea,lang:${code}`);
    expect(url.searchParams.get('title')).toMatch(new RegExp(`^${flag} `, 'u'));
    expect(url.searchParams.get('body')).toContain(`${flag} ${name} (\`${code}\`)`);
  });
});
