import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const item = {
  id: '1',
  title: 'Postgres 18 ships async I/O',
  summary: 'Faster reads.',
  summary_origin: 'source',
  url: 'https://www.postgresql.org/about/news/18',
  kind: 'article',
  topics: [{ id: 'databases', label: 'Databases' }],
  technologies: [],
  author: null,
  language: null,
  published_at: null,
  discovered_at: new Date().toISOString(),
  quality: 0.7,
  source: { slug: 'pg', name: 'PostgreSQL news', homepage_url: 'https://www.postgresql.org/' },
  sources: [],
};

const resource = {
  slug: 'pg-docs',
  kind: 'documentation',
  section: 'resources',
  name: 'PostgreSQL Documentation',
  url: 'https://www.postgresql.org/docs/',
  description: 'The official manual.',
  tags: [],
  repository_url: null,
  license: null,
  featured: false,
};

const paged = (data: unknown[]) => ({
  data,
  meta: { current_page: 1, last_page: 1, per_page: 5, total: data.length },
});

function mock(
  handlers: {
    content?: () => { status: number; body: unknown };
    resources?: () => { status: number; body: unknown };
  } = {},
) {
  const calls: URL[] = [];

  mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === '/api/v1/content') {
      calls.push(url);

      return (handlers.content ?? (() => ({ status: 200, body: paged([item]) })))();
    }
    if (url.pathname === '/api/v1/resources') {
      calls.push(url);

      return (handlers.resources ?? (() => ({ status: 200, body: paged([resource]) })))();
    }

    return undefined;
  });

  return calls;
}

describe('searching beyond tools', () => {
  it('sends nothing to the server until the person asks, and then only the search words', async () => {
    const user = userEvent.setup();
    const calls = mock();

    renderApp('/?q=postgres');

    const button = await screen.findByRole('button', { name: /Also search discoveries and resources for “postgres”/ });

    expect(screen.getByText(/sends your search words, and nothing else/)).toBeInTheDocument();
    expect(calls).toHaveLength(0);

    await user.click(button);

    expect(await screen.findByRole('link', { name: /Postgres 18 ships async I\/O/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /PostgreSQL Documentation/ })).toHaveAttribute(
      'href',
      'https://www.postgresql.org/docs/',
    );
    expect(screen.getByRole('link', { name: 'See all in Discover' })).toHaveAttribute('href', '/discover?q=postgres');
    expect(screen.getByRole('link', { name: 'Open in Resources' })).toHaveAttribute('href', '/resources?q=postgres');

    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const url of calls) {
      expect([...url.searchParams.keys()].filter((key) => key !== 'per_page' && key !== 'page').sort()).toEqual(['q']);
      expect(url.searchParams.get('q')).toBe('postgres');
    }
  });

  it('asks again for a new search, not on its own', async () => {
    const user = userEvent.setup();
    const calls = mock();
    const { router } = renderApp('/?q=postgres');

    await user.click(await screen.findByRole('button', { name: /Also search discoveries/ }));
    await screen.findByRole('link', { name: /Postgres 18/ });
    const before = calls.length;

    await router.navigate('/?q=redis');

    expect(
      await screen.findByRole('button', { name: /Also search discoveries and resources for “redis”/ }),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(before);
  });

  it('is not offered for one letter, or when there is no search', async () => {
    mock();
    const first = renderApp('/?q=a');

    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('button', { name: /Also search discoveries/ })).toBeNull();

    first.unmount();
    mock();
    renderApp('/');

    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('button', { name: /Also search discoveries/ })).toBeNull();
  });

  it('says so when a part finds nothing or fails, and still shows the other', async () => {
    const user = userEvent.setup();

    mock({
      content: () => ({ status: 200, body: paged([]) }),
      resources: () => ({ status: 503, body: { message: 'Down', code: 'service_unavailable', request_id: null } }),
    });
    renderApp('/?q=postgres');

    await user.click(await screen.findByRole('button', { name: /Also search discoveries/ }));

    const discoveries = (await screen.findByRole('heading', { name: 'Discovered content' })).closest(
      'section',
    ) as HTMLElement;

    expect(within(discoveries).getByText('Nothing found here.')).toBeInTheDocument();

    await waitFor(() => {
      const resources = screen
        .getByRole('heading', { name: 'Resources and directory' })
        .closest('section') as HTMLElement;

      expect(within(resources).getByText('Could not search right now.')).toBeInTheDocument();
    });
  });

  it('turns a topic of a result into a Discover filter', async () => {
    const user = userEvent.setup();

    mock();
    const { router } = renderApp('/?q=postgres');

    await user.click(await screen.findByRole('button', { name: /Also search discoveries/ }));
    await user.click(await screen.findByRole('button', { name: 'Databases' }));

    expect(router.state.location.pathname).toBe('/discover');
    expect(router.state.location.search).toContain('topic=databases');
  });
});
