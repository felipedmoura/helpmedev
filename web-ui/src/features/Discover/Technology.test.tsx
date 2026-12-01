import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const blog = { slug: 'blog', name: 'Blog', homepage_url: 'https://blog.example.org' };
const item = {
  id: '1',
  title: 'Laravel 13 ships',
  summary: null,
  summary_origin: null,
  url: 'https://example.com/1',
  kind: 'release',
  topics: [{ id: 'backend', label: 'Backend' }],
  technologies: [
    { id: 'laravel', name: 'Laravel' },
    { id: 'redis', name: 'Redis' },
  ],
  author: null,
  language: null,
  published_at: null,
  discovered_at: new Date().toISOString(),
  quality: 0.7,
  source: blog,
  sources: [],
};

const laravel = {
  id: 'laravel',
  name: 'Laravel',
  topics: [{ id: 'frameworks', label: 'Frameworks' }],
  builds_on: [{ id: 'php', name: 'PHP' }],
  built_on_it: [],
  related: [{ id: 'redis', name: 'Redis', shared: 4 }],
  items_30d: 12,
};

function mock() {
  const feed: URL[] = [];

  mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === '/api/v1/content/technologies/laravel') {
      return { status: 200, body: { data: laravel } };
    }
    if (url.pathname === '/api/v1/content/technologies/redis') {
      return { status: 200, body: { data: { ...laravel, id: 'redis', name: 'Redis', builds_on: [], related: [] } } };
    }
    if (url.pathname.startsWith('/api/v1/content/technologies/')) {
      return { status: 404, body: { message: 'Not found', code: 'not_found', request_id: null } };
    }
    if (url.pathname === '/api/v1/content/topics') {
      return { status: 200, body: { data: { generated_at: '', topics: [], technologies: [] } } };
    }
    if (url.pathname === '/api/v1/content') {
      feed.push(url);

      return { status: 200, body: { data: [item], meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 } } };
    }

    return undefined;
  });

  return feed;
}

describe('exploring by technology', () => {
  it('filters the feed by a technology and shows where it sits', async () => {
    const user = userEvent.setup();
    const feed = mock();
    const { router } = renderApp('/discover');

    const list = await screen.findByRole('list', { name: 'Technology' });

    await user.click(within(list).getByRole('button', { name: 'Laravel' }));

    expect(router.state.location.search).toBe('?technology=laravel');

    const card = await screen.findByRole('region', { name: 'Technology' });

    // PHP › Laravel, with PHP as a way to move up.
    expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent('PHP›builds onLaravel');
    expect(within(card).getByText('12 items in the last 30 days')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Frameworks' })).toBeInTheDocument();
    expect(await within(card).findByRole('button', { name: 'Redis' })).toBeInTheDocument();
    await waitFor(() => {
      expect(feed.at(-1)?.searchParams.get('technology')).toBe('laravel');
    });
  });

  it('moves between related technologies and clears the filter', async () => {
    const user = userEvent.setup();
    const feed = mock();
    const { router } = renderApp('/discover?technology=laravel');

    const card = await screen.findByRole('region', { name: 'Technology' });

    await user.click(await within(card).findByRole('button', { name: 'Redis' }));

    expect(router.state.location.search).toBe('?technology=redis');
    await waitFor(() => {
      expect(feed.at(-1)?.searchParams.get('technology')).toBe('redis');
    });
    expect(await screen.findByRole('heading', { level: 2, name: 'Redis' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear technology' }));

    expect(router.state.location.search).toBe('');
    expect(screen.queryByRole('region', { name: 'Technology' })).toBeNull();
  });

  it('climbs to what a technology builds on', async () => {
    const user = userEvent.setup();

    mock();
    const { router } = renderApp('/discover?technology=laravel');

    await user.click(await screen.findByRole('button', { name: 'PHP' }));

    expect(router.state.location.search).toBe('?technology=php');
  });

  it('says so about a technology it does not know, and ignores a malformed one', async () => {
    mock();
    const first = renderApp('/discover?technology=cobol');

    expect(await screen.findByText('“cobol” is not a technology we know.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear technology' })).toBeInTheDocument();

    first.unmount();
    const feed = mock();

    renderApp('/discover?technology=../../etc');
    await screen.findByRole('link', { name: /Laravel 13 ships/ });

    expect(feed.at(-1)?.searchParams.has('technology')).toBe(false);
    expect(screen.queryByRole('region', { name: 'Technology' })).toBeNull();
  });
});
