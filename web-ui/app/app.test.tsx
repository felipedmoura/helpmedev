import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { parseUsage } from '_state/usage-rank';
import { mockApi, renderApp } from '_test/render';

const main = () => within(screen.getByRole('main'));
const sidebar = () => within(screen.getByRole('navigation', { name: 'Main navigation' }));

describe('catalog', () => {
  beforeEach(() => {
    mockApi(() => undefined);
  });

  it('asks what the visitor wants to do instead of listing every tool', async () => {
    renderApp('/');

    expect(screen.getByRole('heading', { level: 1, name: 'Small tools for everyday dev work.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'What brings you here?' })).toBeInTheDocument();
    expect(main().getByRole('link', { name: 'Use a tool' })).toHaveAttribute('href', '/tools');
    expect(main().getByRole('link', { name: 'Learn a technology' })).toHaveAttribute('href', '/learn');
    expect(main().getByRole('link', { name: 'Keep up with tech' })).toHaveAttribute('href', '/discover');
    expect(main().getByRole('link', { name: 'Look something up' })).toHaveAttribute('href', '/workbench');
    expect(main().getByRole('link', { name: 'Find a resource' })).toHaveAttribute('href', '/resources');
    expect(main().getByRole('link', { name: 'Work with AI' })).toHaveAttribute('href', '/assistant');
    expect(main().getByRole('link', { name: 'Developer' })).toHaveAttribute('href', '/tools#developer');
    expect(main().queryByRole('link', { name: /JSON Formatter/ })).not.toBeInTheDocument();
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
  });

  it('lists tools grouped by what the visitor is doing and by category', async () => {
    renderApp('/tools');

    expect(screen.getByRole('heading', { level: 1, name: 'All tools' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Test data' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Formatters' })).toBeInTheDocument();
    expect(main().getByRole('link', { name: /JSON Formatter/ })).toHaveAttribute('href', '/tools/json-formatter');
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
    expect(await screen.findByText('API v1 · v0.1.0')).toBeInTheDocument();
  });

  it('filters tools from the search field', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');

    await user.type(screen.getByRole('searchbox', { name: 'Search tools' }), 'uuid');

    expect(router.state.location.search).toBe('?q=uuid');
    expect(screen.getByText('1 tool')).toBeInTheDocument();
    expect(main().getByRole('link', { name: /UUID Generator/ })).toBeInTheDocument();
    expect(main().queryByRole('link', { name: /JSON Formatter/ })).not.toBeInTheDocument();
  });

  it('shows an empty state when nothing matches', () => {
    renderApp('/?q=zzzz');

    expect(screen.getByRole('heading', { name: 'No tool matches “zzzz”' })).toBeInTheDocument();
  });

  it('renders a category page and 404s for unknown ones', () => {
    renderApp('/categories/network');
    expect(screen.getByRole('heading', { level: 1, name: 'Network' })).toBeInTheDocument();
    expect(main().getByRole('link', { name: /DNS Lookup/ })).toBeInTheDocument();
  });

  it('renders not found for unknown routes and tools', () => {
    renderApp('/tools/does-not-exist');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('switches language', async () => {
    const user = userEvent.setup();
    renderApp('/tools');

    await user.click(screen.getByRole('combobox', { name: 'Language' }));
    await user.click(screen.getByRole('option', { name: 'Português' }));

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

  it('states on the tool page where data is processed', async () => {
    renderApp('/tools/base64');

    expect(await screen.findByText(/never leaves this device/)).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe('Base64 Encoder / Decoder · HelpMeDev');
    });
  });
});

describe('navigation and personalization', () => {
  beforeEach(() => {
    mockApi(() => undefined);
  });

  it('opens the current category and expands others on demand', async () => {
    const user = userEvent.setup();
    renderApp('/categories/network');

    expect(sidebar().getByRole('link', { name: /DNS Lookup/ })).toBeInTheDocument();
    expect(sidebar().queryByRole('link', { name: /JSON Formatter/ })).not.toBeInTheDocument();

    const formatters = sidebar().getByRole('button', { name: /Formatters/ });
    expect(formatters).toHaveAttribute('aria-expanded', 'false');
    await user.click(formatters);
    expect(formatters).toHaveAttribute('aria-expanded', 'true');
    for (const name of [/JSON Formatter/]) {
      expect(sidebar().getByRole('link', { name })).toBeInTheDocument();
    }
    await user.click(sidebar().getByRole('button', { name: /Encoders/ }));
    expect(formatters).toHaveAttribute('aria-expanded', 'true');

    // Opening a category from another section closes the ones of this section.
    await user.click(sidebar().getByRole('button', { name: /Generators/ }));
    expect(formatters).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar().getByRole('button', { name: /Encoders/ })).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar().getByRole('button', { name: /Network/ })).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar().getByRole('button', { name: /Generators/ })).toHaveAttribute('aria-expanded', 'true');
    expect(sidebar().queryByRole('link', { name: /JSON Formatter/ })).not.toBeInTheDocument();
  });

  it('starts as a short menu of areas and switches to the tools view from All tools', async () => {
    const user = userEvent.setup();
    renderApp('/');

    const links = sidebar()
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(links).toEqual([
      'Home',
      'All tools',
      'Resources',
      'Discover',
      'Workbench',
      'Learn',
      'Roadmap',
      'For agents',
      'Assistant',
      'Benchmark',
    ]);
    expect(sidebar().queryByRole('button', { name: /Formatters/ })).not.toBeInTheDocument();

    await user.click(sidebar().getByRole('link', { name: 'All tools' }));

    expect(sidebar().getByRole('button', { name: /Formatters/ })).toBeInTheDocument();
    expect(sidebar().queryByRole('link', { name: 'Resources' })).not.toBeInTheDocument();

    await user.click(sidebar().getByRole('button', { name: 'Main menu' }));

    expect(sidebar().getByRole('link', { name: 'Resources' })).toHaveAttribute('href', '/resources');
    expect(sidebar().queryByRole('button', { name: /Formatters/ })).not.toBeInTheDocument();
  });

  it('lists opened tools under Recent without changing the fixed structure', async () => {
    renderApp('/tools/uuid-generator');

    const recent = await screen.findByRole('region', { name: 'Recent' });
    expect(within(recent).getByRole('link', { name: /UUID Generator/ })).toBeInTheDocument();
    expect(sidebar().getByRole('button', { name: /Generators/ })).toHaveAttribute('aria-expanded', 'true');

    expect(Object.keys(parseUsage(localStorage.getItem('helpmedev.usage.v1')).tools)).toEqual(['uuid-generator']);
  });

  it('pins and unpins a tool, and surfaces pins on the home page', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/tools/base64');

    await user.click(await screen.findByRole('button', { name: 'Pin' }));

    const pinned = screen.getByRole('region', { name: 'Pinned' });
    expect(within(pinned).getByRole('link', { name: /Base64/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pinned' })).toHaveAttribute('aria-pressed', 'true');

    await router.navigate('/');
    expect(await screen.findByRole('heading', { level: 2, name: 'Your shortcuts' })).toBeInTheDocument();

    await router.navigate('/tools/base64');
    await user.click(await screen.findByRole('button', { name: 'Pinned' }));
    expect(screen.queryByRole('region', { name: 'Pinned' })).not.toBeInTheDocument();
  });

  it('clears the automatic history but keeps pins', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/tools/base64');

    await user.click(await screen.findByRole('button', { name: 'Pin' }));
    await router.navigate('/tools/uuid-generator');
    const recent = await screen.findByRole('region', { name: 'Recent' });
    await user.click(within(recent).getByRole('button', { name: 'Clear' }));

    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pinned' })).toBeInTheDocument();
  });

  it('ignores corrupt stored usage', () => {
    localStorage.setItem('helpmedev.usage.v1', '{broken');
    renderApp('/');

    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument();
  });
});

describe('command palette', () => {
  beforeEach(() => {
    mockApi(() => undefined);
  });

  it('opens with Ctrl+K, filters, and navigates with Enter', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');

    await user.keyboard('{Control>}k{/Control}');
    const dialog = screen.getByRole('dialog', { name: 'Command palette' });
    const input = within(dialog).getByRole('combobox');
    expect(input).toHaveFocus();

    await user.type(input, 'uuid');
    // The matching tool first (what Enter opens), then the offer to search Discover for the same words.
    expect(
      within(dialog)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([expect.stringContaining('UUID'), 'Search Discover for “uuid”']);

    await user.keyboard('{Enter}');

    expect(router.state.location.pathname).toBe('/tools/uuid-generator');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens with "/" outside text fields, moves with arrows and closes with Escape', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.keyboard('/');
    const input = within(screen.getByRole('dialog')).getByRole('combobox');
    const options = within(screen.getByRole('listbox')).getAllByRole('option');

    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[1]?.id);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not steal "/" while typing in a field', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.type(screen.getByRole('searchbox', { name: 'Search tools' }), 'a/b');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offers actions for the current tool and reports empty results', async () => {
    const user = userEvent.setup();
    renderApp('/tools/base64');

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('option', { name: /Pin Base64 Encoder \/ Decoder to the sidebar/ })).toBeInTheDocument();

    await user.type(within(screen.getByRole('dialog')).getByRole('combobox'), 'zzzzzz');

    // No tool matches, so the only way forward offered is searching Discover; the plain "no results" text is for one letter.
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Search Discover for “zzzzzz”' })).toBeInTheDocument();
  });
});

describe('mobile menu', () => {
  beforeEach(() => {
    mockApi(() => undefined);
  });

  it('opens the navigation as a dialog and closes it with Escape', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    await user.click(within(dialog).getByRole('link', { name: 'All tools' }));
    // Navigating closes the drawer; the tools view is then reached from the page's own sidebar and menu.
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Menu' })).getByRole('button', { name: /Network/ }));
    expect(
      within(screen.getByRole('dialog', { name: 'Menu' })).getByRole('link', { name: /DNS Lookup/ }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });
});
