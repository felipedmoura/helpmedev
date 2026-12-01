import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const empty = { data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } };

beforeEach(() => {
  mockApi((raw) => {
    const path = new URL(raw, 'http://localhost').pathname;

    if (path === '/api/v1/content/topics') {
      return { status: 200, body: { data: { generated_at: '', topics: [], technologies: [] } } };
    }

    return path === '/api/v1/content' ? { status: 200, body: empty } : undefined;
  });
});

describe('command palette: Discover', () => {
  it('offers to search Discover for what was typed, and opens it with the query', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');

    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox', { name: 'Command palette' }), 'rust async');
    await user.click(await screen.findByRole('option', { name: 'Search Discover for “rust async”' }));

    expect(router.state.location.pathname).toBe('/discover');
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe('rust async');
    expect(await screen.findByRole('searchbox')).toHaveValue('rust async');
  });

  it('is not offered without something to search, or for a single letter', async () => {
    const user = userEvent.setup();

    renderApp('/');
    await user.keyboard('{Control>}k{/Control}');

    const box = await screen.findByRole('combobox', { name: 'Command palette' });

    expect(screen.queryByRole('option', { name: /Search Discover for/ })).toBeNull();

    await user.type(box, 'r');

    expect(screen.queryByRole('option', { name: /Search Discover for/ })).toBeNull();
  });
});
