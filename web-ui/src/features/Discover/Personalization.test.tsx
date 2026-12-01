import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

import { activityStorageKey, preferencesStorageKey } from '_state/interest-model';

const source = { slug: 'blog', name: 'Blog', homepage_url: 'https://blog.example.org' };
const other = { slug: 'other', name: 'Other', homepage_url: 'https://other.example.org' };

function item(id: string, topic: string, quality: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `Item ${id}`,
    summary: null,
    summary_origin: null,
    url: `https://example.com/${id}`,
    kind: 'article',
    topics: [{ id: topic, label: topic }],
    technologies: [],
    author: null,
    language: null,
    published_at: new Date(Date.now() - 3_600_000).toISOString(),
    discovered_at: new Date().toISOString(),
    quality,
    source,
    sources: [],
    ...overrides,
  };
}

// Equal quality and recency, so only interests can reorder them.
const feed = [
  item('a', 'frontend', 0.6),
  item('b', 'cybersecurity', 0.6, { source: other }),
  item('c', 'databases', 0.6),
];

function mockFeed() {
  mockApi((raw) => {
    const url = new URL(raw, 'http://localhost');

    if (url.pathname === '/api/v1/content') {
      return { status: 200, body: { data: feed, meta: { current_page: 1, last_page: 1, per_page: 100, total: 3 } } };
    }
    if (url.pathname === '/api/v1/content/topics') {
      return { status: 200, body: { data: { generated_at: '', topics: [], technologies: [] } } };
    }

    return undefined;
  });
}

const order = () =>
  screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent.replace(/\s*\(.*\)$/, ''));

beforeEach(() => {
  localStorage.clear();
  mockFeed();
});

describe('"For you"', () => {
  it('is offered, but never the default view', async () => {
    renderApp('/discover');

    expect(await screen.findByRole('radio', { name: "What's new", checked: true })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'For you' })).toBeInTheDocument();
  });

  it('is simply the best recent content until it knows your interests', async () => {
    renderApp('/discover?view=foryou');

    await screen.findByText('Item a');

    expect(screen.queryByText(/Because you follow/)).toBeNull();
    expect(screen.getByText('Your interests')).toBeInTheDocument();
  });

  it('follows a topic: that content comes first and says why', async () => {
    const user = userEvent.setup();

    renderApp('/discover?view=foryou');
    await screen.findByText('Item a');

    await user.click(screen.getByRole('button', { name: 'Follow: Cybersecurity' }));

    await waitFor(() => {
      expect(order()[0]).toBe('Item b');
    });
    expect(screen.getByText('Because you follow or read about Cybersecurity')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow: Cybersecurity' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem(preferencesStorageKey) ?? '{}')).toMatchObject({
      explicit: { cybersecurity: 'follow' },
    });

    await user.click(screen.getByRole('button', { name: 'Follow: Cybersecurity' }));

    await waitFor(() => {
      expect(screen.queryByText(/Because you follow/)).toBeNull();
    });
  });

  it('mutes a topic: it disappears', async () => {
    const user = userEvent.setup();

    renderApp('/discover?view=foryou');
    await screen.findByText('Item a');
    await user.click(screen.getByRole('button', { name: 'Mute: Frontend' }));

    await waitFor(() => {
      expect(screen.queryByText('Item a')).toBeNull();
    });
    expect(screen.getByText('Item b')).toBeInTheDocument();
  });

  it('learns from what you open, only as topics, and the result can be reset', async () => {
    const user = userEvent.setup();

    renderApp('/discover?view=foryou');

    const link = await screen.findByRole('link', { name: /Item c/ });

    // Stay on the page: the link would open a new tab in a browser.
    link.addEventListener('click', (event) => {
      event.preventDefault();
    });
    await user.click(link);

    const stored = localStorage.getItem(activityStorageKey) ?? '';

    expect(JSON.parse(stored)).toMatchObject([{ type: 'item_opened', topics: ['databases'] }]);
    expect(stored).not.toContain('example.com');
    expect(stored).not.toContain('Item c');
    expect(await screen.findByText(/From your activity/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset my profile' }));

    expect(localStorage.getItem(activityStorageKey)).toBeNull();
    expect(await screen.findByText('Profile reset.')).toBeInTheDocument();
  });

  it('can be turned off from the panel: nothing is recorded or reordered, and it can be turned back on', async () => {
    const user = userEvent.setup();

    renderApp('/discover?view=foryou');
    await screen.findByText('Item a');
    await user.click(screen.getByRole('button', { name: 'Turn off personalization' }));

    expect(await screen.findByText('Personalization is off')).toBeInTheDocument();
    expect(screen.queryByText('Item a')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Turn on' }));

    expect(await screen.findByText('Item a')).toBeInTheDocument();
  });

  it('records nothing when it is off, whichever view is used', async () => {
    const user = userEvent.setup();

    localStorage.setItem(preferencesStorageKey, JSON.stringify({ enabled: false, explicit: {} }));
    renderApp('/discover');

    const link = await screen.findByRole('link', { name: /Item a/ });

    link.addEventListener('click', (event) => {
      event.preventDefault();
    });
    await user.click(link);

    expect(localStorage.getItem(activityStorageKey)).toBeNull();
    expect(screen.queryByRole('radio', { name: 'For you' })).toBeNull();
  });
});

describe('privacy controls', () => {
  it('shows how much is kept, and turns personalization off and resets the profile', async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      activityStorageKey,
      JSON.stringify([{ type: 'item_opened', at: Date.now() - 1000, topics: ['apis'] }]),
    );
    renderApp('/privacy');

    const section = (await screen.findByRole('heading', { name: 'Personalization' })).closest('section') as HTMLElement;

    expect(within(section).getByText('1 action is kept here (90 days at most).')).toBeInTheDocument();

    await user.click(within(section).getByRole('checkbox', { name: 'Personalize what I see' }));

    expect(JSON.parse(localStorage.getItem(preferencesStorageKey) ?? '{}')).toMatchObject({ enabled: false });

    await user.click(within(section).getByRole('button', { name: 'Reset my profile' }));

    expect(localStorage.getItem(activityStorageKey)).toBeNull();
    expect(within(section).getByText('0 actions are kept here (90 days at most).')).toBeInTheDocument();
  });
});

describe('home', () => {
  it('suggests tools only once there is a real interest, and never when it is off', async () => {
    const events = Array.from({ length: 4 }, (_, index) => ({
      type: 'item_opened',
      at: Date.now() - index * 1000,
      topics: ['cybersecurity'],
    }));

    localStorage.setItem(activityStorageKey, JSON.stringify(events));
    const first = renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Picked for your interests' })).toBeInTheDocument();

    first.unmount();
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ enabled: false, explicit: {} }));
    renderApp('/');

    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('heading', { name: 'Picked for your interests' })).toBeNull();
  });

  it('shows no suggestions to someone with no history', async () => {
    renderApp('/');

    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('heading', { name: 'Picked for your interests' })).toBeNull();
  });
});
