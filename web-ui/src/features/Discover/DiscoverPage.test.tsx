import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const hn = { slug: 'hacker-news', name: 'Hacker News', homepage_url: 'https://news.ycombinator.com/' };
const blog = { slug: 'go-blog', name: 'The Go Blog', homepage_url: 'https://go.dev/blog/' };

const item = {
  id: '01',
  title: 'Go 1.27 brings a new JSON package',
  summary: 'The encoding/json/v2 package is here.',
  summary_origin: 'source',
  url: 'https://go.dev/blog/jsonv2',
  kind: 'article',
  topics: [
    { id: 'programming_languages', label: 'Programming Languages' },
    { id: 'backend', label: 'Backend' },
  ],
  technologies: [{ id: 'go', name: 'Go' }],
  author: 'The Go team',
  language: 'en',
  published_at: new Date(Date.now() - 3 * 3_600_000).toISOString(),
  discovered_at: new Date().toISOString(),
  quality: 0.8,
  source: blog,
  sources: [
    { source: blog, url: 'https://go.dev/blog/jsonv2', metrics: {}, first_seen_at: new Date().toISOString() },
    {
      source: hn,
      url: 'https://news.ycombinator.com/item?id=1',
      metrics: { points: 851, comments: 419 },
      first_seen_at: new Date().toISOString(),
    },
  ],
};

const undated = {
  ...item,
  id: '02',
  title: 'Undated release',
  published_at: null,
  summary: null,
  sources: [],
  source: null,
};

const topics = {
  data: {
    generated_at: new Date().toISOString(),
    topics: [
      { id: 'programming_languages', label: 'x', count: 12, recent: 5, trend: 2.1, trending: true },
      { id: 'backend', label: 'x', count: 7, recent: 1, trend: 1, trending: false },
    ],
    technologies: [],
  },
};

const page = (data: unknown[], total = data.length) => ({
  data,
  meta: { current_page: 1, last_page: 1, per_page: 20, total },
});

function mockDiscover(search: (url: URL) => unknown = () => page([item, undated])) {
  const searches: URL[] = [];

  mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === '/api/v1/content/topics') {
      return { status: 200, body: topics };
    }
    if (url.pathname === '/api/v1/content/sources') {
      return {
        status: 200,
        body: { data: [{ ...blog, connector: 'rss', health: 'healthy', last_success_at: null, published_items: 12 }] },
      };
    }
    if (url.pathname === '/api/v1/content') {
      searches.push(url);

      return { status: 200, body: search(url) };
    }
    if (url.pathname === '/api/v1/resources/facets') {
      return { status: 200, body: { data: { kinds: [{ kind: 'library', section: 'discover', count: 1 }], tags: [] } } };
    }
    if (url.pathname === '/api/v1/resources') {
      return { status: 200, body: page([]) };
    }

    return undefined;
  });

  return searches;
}

describe('discover feed', () => {
  it('shows what was found, linked to the original, with its sources and figures', async () => {
    mockDiscover();
    renderApp('/discover');

    const link = await screen.findByRole('link', { name: /Go 1\.27 brings a new JSON package/ });

    expect(link).toHaveAttribute('href', 'https://go.dev/blog/jsonv2');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('rel')).toContain('nofollow');
    expect(screen.getByText('The encoding/json/v2 package is here.')).toBeInTheDocument();
    expect(screen.getByText('3 hours ago')).toBeInTheDocument();
    expect(screen.getAllByText('Go').length).toBeGreaterThan(0);

    // Where else it appeared, with the figures that source reported.
    const also = screen.getByText(/Also on/).closest('p');

    expect(also).not.toBeNull();
    expect(within(also as HTMLElement).getByRole('link', { name: 'Hacker News' })).toHaveAttribute(
      'href',
      'https://news.ycombinator.com/item?id=1',
    );
    expect(also).toHaveTextContent('851 points, 419 comments');
    expect(await screen.findByText('2 items')).toBeInTheDocument();
  });

  it('shows no time for an item the source did not date', async () => {
    mockDiscover();
    renderApp('/discover');

    const row = (await screen.findByRole('link', { name: /Undated release/ })).closest('li') as HTMLElement;

    expect(within(row).queryByRole('time')).toBeNull();
    expect(row.querySelector('time')).toBeNull();
  });

  it('marks rising topics and filters by topic through the API', async () => {
    const user = userEvent.setup();
    const searches = mockDiscover();
    renderApp('/discover');

    const group = await screen.findByRole('group', { name: 'Topics' });
    const rising = within(group).getByRole('button', { name: /Programming Languages/ });

    expect(rising).toHaveTextContent('rising');
    expect(within(group).getByRole('button', { name: /Backend/ })).not.toHaveTextContent('rising');

    await user.click(rising);

    await waitFor(() => {
      expect(searches.at(-1)?.searchParams.getAll('topic[]')).toEqual(['programming_languages']);
    });
    expect(rising).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(group).getByRole('button', { name: /Backend/ }));

    await waitFor(() => {
      expect(searches.at(-1)?.searchParams.getAll('topic[]')).toEqual(['programming_languages', 'backend']);
    });
  });

  it('filters by kind and sort, and clears everything', async () => {
    const user = userEvent.setup();
    const searches = mockDiscover();
    renderApp('/discover');

    await screen.findByRole('link', { name: /Go 1\.27/ });
    await user.click(
      within(screen.getByRole('group', { name: 'Type' })).getByRole('button', { name: 'Security advisory' }),
    );
    await user.click(screen.getByRole('radio', { name: 'Best' }));

    await waitFor(() => {
      const last = searches.at(-1);

      expect(last?.searchParams.get('kind')).toBe('advisory');
      expect(last?.searchParams.get('sort')).toBe('top');
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    // Back to the unfiltered feed (served from cache, so no new request): the UI is what shows it.
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    });
    expect(within(screen.getByRole('group', { name: 'Type' })).getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('radio', { name: 'Newest', checked: true })).toBeInTheDocument();
  });

  it('restores filters from the URL', async () => {
    const searches = mockDiscover();
    renderApp('/discover?topic=cybersecurity&topic=bogus&kind=advisory&q=cve');

    await screen.findByRole('link', { name: /Go 1\.27/ });

    const request = searches.at(-1);

    expect(request?.searchParams.getAll('topic[]')).toEqual(['cybersecurity']);
    expect(request?.searchParams.get('kind')).toBe('advisory');
    expect(request?.searchParams.get('q')).toBe('cve');
    expect(screen.getByRole('searchbox')).toHaveValue('cve');
  });

  it('is honest when nothing has been collected yet, and when a search finds nothing', async () => {
    mockDiscover(() => page([]));
    const first = renderApp('/discover');

    expect(await screen.findByText('Sources are still being collected')).toBeInTheDocument();

    first.unmount();
    mockDiscover(() => page([]));
    renderApp('/discover?q=zzz');

    expect(await screen.findByText('Nothing matches')).toBeInTheDocument();
  });

  it('reports an API failure and can retry', async () => {
    const user = userEvent.setup();
    let fail = true;

    mockApi((raw) => {
      const url = new URL(raw, 'http://localhost');

      if (url.pathname === '/api/v1/content/topics') {
        return { status: 200, body: topics };
      }
      if (url.pathname === '/api/v1/content') {
        return fail
          ? { status: 503, body: { message: 'Down', code: 'service_unavailable', request_id: null } }
          : { status: 200, body: page([item]) };
      }

      return undefined;
    });
    renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    fail = false;
    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('link', { name: /Go 1\.27/ })).toBeInTheDocument();
  });

  it('lists the sources only when asked', async () => {
    const user = userEvent.setup();

    mockDiscover();
    renderApp('/discover');
    await screen.findByRole('link', { name: /Go 1\.27/ });

    expect(screen.queryByRole('link', { name: 'The Go Blog' })).toBeNull();

    await user.click(screen.getByText('Where does this come from?'));

    const source = await screen.findByRole('link', { name: 'The Go Blog' });

    expect(source).toHaveAttribute('href', 'https://go.dev/blog/');
    expect(source.closest('li')).toHaveTextContent('working');
  });
});

describe('discover views', () => {
  it('keeps old directory links working', async () => {
    mockDiscover();
    renderApp('/discover?kind=library');

    expect(await screen.findByRole('radio', { name: 'Directory', checked: true })).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Type' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Best' })).toBeNull();
  });

  it('opens the directory for ?tag= links too, and switches between the views', async () => {
    const user = userEvent.setup();

    mockDiscover();
    renderApp('/discover?tag=php');

    expect(await screen.findByRole('radio', { name: 'Directory', checked: true })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: "What's new" }));

    expect(await screen.findByRole('link', { name: /Go 1\.27/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: "What's new", checked: true })).toBeInTheDocument();
  });
});
