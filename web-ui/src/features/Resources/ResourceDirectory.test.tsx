import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const zod = {
  slug: 'zod',
  kind: 'library',
  section: 'discover',
  name: 'Zod',
  url: 'https://zod.dev/',
  description: 'Schema validation.',
  tags: ['typescript', 'validation'],
  repository_url: 'https://github.com/colinhacks/zod',
  license: 'MIT',
  featured: true,
};

const page = (data: unknown[], current = 1, last = 1) => ({
  data,
  meta: { current_page: current, last_page: last, per_page: 24, total: data.length + (last - current) * 24 },
});

const facets = {
  data: {
    kinds: [
      { kind: 'library', section: 'discover', count: 1 },
      { kind: 'api', section: 'discover', count: 2 },
    ],
    tags: [{ tag: 'typescript', count: 1 }],
  },
};

function mockCatalog(search: (url: URL) => { status: number; body: unknown }) {
  return mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === '/api/v1/resources/facets') {
      return { status: 200, body: facets };
    }
    if (url.pathname === '/api/v1/resources') {
      return search(url);
    }

    return undefined;
  });
}

describe('resource directory', () => {
  it('opens the workbench with its own kinds and keeps every entry linked to its source', async () => {
    const tldr = {
      slug: 'tldr-pages',
      kind: 'cheatsheet',
      section: 'workbench',
      name: 'tldr pages',
      url: 'https://tldr.sh/',
      description: 'Short command-line summaries.',
      tags: ['cli'],
      repository_url: 'https://github.com/tldr-pages/tldr',
      license: 'CC-BY-4.0',
      featured: false,
    };

    mockApi((raw) => {
      const url = new URL(raw, 'http://localhost');

      if (url.pathname === '/api/v1/resources/facets') {
        return {
          status: 200,
          body: { data: { kinds: [{ kind: 'cheatsheet', section: 'workbench', count: 1 }], tags: [] } },
        };
      }

      return url.pathname === '/api/v1/resources' ? { status: 200, body: page([tldr]) } : undefined;
    });
    renderApp('/workbench');

    expect(screen.getByRole('heading', { level: 1, name: 'Workbench' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /tldr pages/ })).toHaveAttribute('href', 'https://tldr.sh/');
    expect(screen.getByText('License: CC-BY-4.0')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Cheat sheet/ })).toBeInTheDocument();
  });

  it('lists the section with localized kinds, links and facets', async () => {
    const fetchMock = mockCatalog(() => ({ status: 200, body: page([zod]) }));
    renderApp('/discover?view=directory');

    expect(screen.getByRole('heading', { level: 1, name: 'Discover' })).toBeInTheDocument();
    const link = await screen.findByRole('link', { name: /Zod/ });
    expect(link).toHaveAttribute('href', 'https://zod.dev/');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('1 result')).toBeInTheDocument();
    expect(screen.getByText('Featured')).toBeInTheDocument();
    expect(screen.getByText('License: MIT')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('section=discover'))).toBe(true);
  });

  it('filters by kind and tag through the URL', async () => {
    const fetchMock = mockCatalog(() => ({ status: 200, body: page([zod]) }));
    const user = userEvent.setup();
    const { router } = renderApp('/discover?view=directory');

    await user.click(await screen.findByRole('button', { name: /^API/ }));
    expect(router.state.location.search).toBe('?view=directory&kind=api');

    const tags = screen.getByRole('group', { name: 'Tags' });
    await user.click(within(tags).getByRole('button', { name: '#typescript' }));
    expect(router.state.location.search).toBe('?view=directory&kind=api&tag=typescript');

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url]) => String(url).includes('kind=api') && String(url).includes('tag=typescript'),
        ),
      ).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    // Clearing keeps the page's own view: the person stays in the directory.
    expect(router.state.location.search).toBe('?view=directory');
  });

  it('debounces the search box into the query', async () => {
    const fetchMock = mockCatalog(() => ({ status: 200, body: page([]) }));
    const user = userEvent.setup();
    renderApp('/resources');

    await user.type(screen.getByRole('searchbox', { name: 'Search the catalog' }), 'http');

    expect(await screen.findByRole('heading', { name: 'Nothing found' })).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=http'))).toBe(true);
    });
    expect(fetchMock.mock.calls.some(([url]) => /q=htt(&|$)/.test(String(url)))).toBe(false);
  });

  it('loads more pages', async () => {
    mockCatalog((url) =>
      url.searchParams.get('page') === '2'
        ? { status: 200, body: page([{ ...zod, slug: 'other', name: 'Other' }], 2, 2) }
        : { status: 200, body: page([zod], 1, 2) },
    );
    const user = userEvent.setup();
    renderApp('/discover?view=directory');

    await user.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('link', { name: /Other/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Zod/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('shows a retryable error', async () => {
    mockCatalog(() => ({ status: 503, body: { message: 'x', code: 'service_unavailable', request_id: null } }));
    renderApp('/discover?view=directory');

    expect(await screen.findByText('This service is temporarily unavailable. Try again later.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('keeps favorites in this browser and can show only them', async () => {
    const other = { ...zod, slug: 'other', name: 'Other lib', featured: false };

    mockCatalog(() => ({ status: 200, body: page([zod, other]) }));
    const user = userEvent.setup();
    renderApp('/discover?view=directory');

    await user.click(await screen.findByRole('button', { name: 'Add Zod to favorites' }));
    expect(screen.getByRole('button', { name: 'Remove Zod from favorites' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('helpmedev.favorites.v1') ?? '[]')).toEqual(['zod']);

    await user.click(screen.getByRole('checkbox', { name: 'Favorites only' }));
    expect(screen.getByText('Zod')).toBeInTheDocument();
    expect(screen.queryByText('Other lib')).not.toBeInTheDocument();
  });
});
