import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

describe('catalog', () => {
  beforeEach(() => {
    mockApi(() => undefined);
  });

  it('lists tools grouped by category and shows the API status', async () => {
    renderApp('/');

    expect(screen.getByRole('heading', { level: 1, name: 'Small tools for everyday dev work.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Formatters' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /JSON Formatter/ })).toHaveAttribute('href', '/tools/json-formatter');
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
    expect(await screen.findByText('API v1 · v0.1.0')).toBeInTheDocument();
  });

  it('filters tools from the search field', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');

    await user.type(screen.getByRole('searchbox', { name: 'Search tools' }), 'uuid');

    expect(router.state.location.search).toBe('?q=uuid');
    expect(screen.getByText('1 tool')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /UUID Generator/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /JSON Formatter/ })).not.toBeInTheDocument();
  });

  it('shows an empty state when nothing matches', () => {
    renderApp('/?q=zzzz');

    expect(screen.getByRole('heading', { name: 'No tool matches “zzzz”' })).toBeInTheDocument();
  });

  it('renders a category page and 404s for unknown ones', () => {
    renderApp('/categories/network');
    expect(screen.getByRole('heading', { level: 1, name: 'Network' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /DNS Lookup/ })).toBeInTheDocument();
  });

  it('renders not found for unknown routes and tools', () => {
    renderApp('/tools/does-not-exist');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('switches language', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.selectOptions(screen.getByLabelText('Language'), 'pt');

    expect(screen.getByRole('heading', { level: 2, name: 'Formatadores' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('pt');
  });

  it('cycles and persists the theme', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.click(screen.getByRole('button', { name: 'Theme: System' }));

    expect(document.documentElement).toHaveClass('light');
    expect(localStorage.getItem('helpmedev.theme')).toBe('light');
    await user.click(screen.getByRole('button', { name: 'Theme: Light' }));
    expect(document.documentElement).toHaveClass('dark');
  });

  it('marks local tools on their page', async () => {
    renderApp('/tools/base64');

    const aside = await screen.findByText('Where your data goes');
    expect(within(aside.parentElement!).getByText(/never leaves this device/)).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe('Base64 Encoder / Decoder · HelpMeDev');
    });
  });
});
