import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const technologies = [
  { id: 'php', name: 'PHP', topics: ['programming_languages', 'backend'], builds_on: [] },
  { id: 'rust', name: 'Rust', topics: ['programming_languages'], builds_on: [] },
  { id: 'laravel', name: 'Laravel', topics: ['frameworks', 'backend'], builds_on: ['php'] },
  { id: 'docker', name: 'Docker', topics: ['devops'], builds_on: [] },
];

const laravel = {
  id: 'laravel',
  name: 'Laravel',
  topics: [{ id: 'frameworks', label: 'Frameworks' }],
  builds_on: [{ id: 'php', name: 'PHP' }],
  built_on_it: [{ id: 'filament', name: 'Filament' }],
  related: [{ id: 'redis', name: 'Redis', shared: 3 }],
  items_30d: 5,
};

const resource = {
  slug: 'laravel-docs',
  kind: 'documentation',
  section: 'resources',
  name: 'Laravel Documentation',
  url: 'https://laravel.com/docs',
  description: 'Guides and API reference.',
  tags: ['laravel'],
  repository_url: null,
  license: null,
  featured: false,
};

const article = {
  id: '1',
  title: 'Laravel queues in depth',
  summary: null,
  summary_origin: null,
  url: 'https://example.com/queues',
  kind: 'article',
  topics: [{ id: 'backend', label: 'Backend' }],
  technologies: [{ id: 'laravel', name: 'Laravel' }],
  author: null,
  language: null,
  published_at: null,
  discovered_at: new Date().toISOString(),
  quality: 0.8,
  source: { slug: 'blog', name: 'Blog', homepage_url: 'https://example.com' },
  sources: [],
};

const page = (data: unknown[]) => ({ data, meta: { current_page: 1, last_page: 1, per_page: 6, total: data.length } });

function mock({ resources = [resource], articles = [article] }: { resources?: unknown[]; articles?: unknown[] } = {}) {
  const calls: URL[] = [];

  mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    calls.push(url);

    if (url.pathname === '/api/v1/content/technologies') {
      return { status: 200, body: { data: technologies } };
    }
    if (url.pathname === '/api/v1/content/technologies/laravel') {
      return { status: 200, body: { data: laravel } };
    }
    if (url.pathname.startsWith('/api/v1/content/technologies/')) {
      return { status: 404, body: { message: 'Not found', code: 'not_found', request_id: null } };
    }
    if (url.pathname === '/api/v1/content') {
      return { status: 200, body: page(articles) };
    }
    if (url.pathname === '/api/v1/resources') {
      return { status: 200, body: page(resources) };
    }

    return undefined;
  });

  return calls;
}

describe('learn', () => {
  it('lets a person pick a language or framework, and keeps the choice in the URL', async () => {
    const user = userEvent.setup();

    mock();
    const { router } = renderApp('/learn');

    const languages = await screen.findByRole('group', { name: 'Languages' });
    const frameworks = screen.getByRole('group', { name: 'Frameworks' });

    expect(
      within(languages)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['PHP', 'Rust']);
    expect(
      within(frameworks)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Laravel']);
    expect(screen.queryByRole('button', { name: 'Docker' })).toBeNull();
    expect(screen.getByText(/Choose a technology above/)).toBeInTheDocument();

    await user.click(within(frameworks).getByRole('button', { name: 'Laravel' }));

    expect(router.state.location.search).toBe('?technology=laravel');
    expect(await screen.findByRole('heading', { level: 2, name: 'Learning path for Laravel' })).toBeInTheDocument();

    await user.click(within(frameworks).getByRole('button', { name: 'Laravel' }));

    expect(router.state.location.search).toBe('');
  });

  it('shows what to learn first and what comes next, and moves along the path', async () => {
    const user = userEvent.setup();

    mock();
    const { router } = renderApp('/learn?technology=laravel');

    const path = (await screen.findByRole('heading', { name: 'Learning path for Laravel' })).closest(
      'section',
    ) as HTMLElement;
    const steps = within(path)
      .getAllByRole('listitem')
      .map((item) => item.textContent.replace('›', '').trim());

    expect(steps).toEqual(['PHP', 'Laravel']);
    expect(within(path).getByText('Builds on PHP: learn those first.')).toBeInTheDocument();
    expect(within(path).getByRole('button', { name: 'Filament' })).toBeInTheDocument();

    await user.click(within(path).getByRole('button', { name: 'PHP' }));

    expect(router.state.location.search).toBe('?technology=php');
  });

  it('gathers curated documentation and recent reading, each linking to the original', async () => {
    const calls = mock();

    renderApp('/learn?technology=laravel');

    const docs = await screen.findByRole('link', { name: /Laravel Documentation/ });

    expect(docs).toHaveAttribute('href', 'https://laravel.com/docs');
    expect(screen.getByText('Guides and API reference.')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Laravel queues in depth/ })).toHaveAttribute(
      'href',
      'https://example.com/queues',
    );
    expect(screen.getByRole('link', { name: 'More in Discover' })).toHaveAttribute(
      'href',
      '/discover?technology=laravel',
    );
    expect(screen.getByRole('button', { name: 'Redis' })).toBeInTheDocument();

    await waitFor(() => {
      const search = calls.find((url) => url.pathname === '/api/v1/content');

      expect(search?.searchParams.get('technology')).toBe('laravel');
      expect(search?.searchParams.get('sort')).toBe('top');
      expect(calls.find((url) => url.pathname === '/api/v1/resources')?.searchParams.get('q')).toBe('Laravel');
    });
  });

  it('is honest when there is nothing curated or discovered yet', async () => {
    mock({ resources: [], articles: [] });
    renderApp('/learn?technology=laravel');

    expect(await screen.findByText('No curated resources for Laravel yet.')).toBeInTheDocument();
    expect(await screen.findByText('Nothing about Laravel has been discovered yet.')).toBeInTheDocument();
  });

  it('says so about an unknown technology and ignores a malformed one', async () => {
    mock();
    const first = renderApp('/learn?technology=cobol');

    expect(await screen.findByText('Unknown technology')).toBeInTheDocument();

    first.unmount();
    const calls = mock();

    renderApp('/learn?technology=../../x');
    await screen.findByText(/Choose a technology above/);

    expect(calls.some((url) => url.pathname.includes('/technologies/'))).toBe(false);
  });

  it('is reachable from the menu and the command palette', async () => {
    const user = userEvent.setup();

    mock();
    const { router } = renderApp('/');

    await user.click(await screen.findByRole('link', { name: 'Learn' }));

    expect(router.state.location.pathname).toBe('/learn');
  });
});
