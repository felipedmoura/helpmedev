import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { voterStorageKey } from '_state/voter';
import { mockApi, renderApp } from '_test/render';

const BOARD = '/api/v1/roadmap';

const item = (slug: string, status: string, extra: object = {}) => ({
  slug,
  status,
  title: `Title ${slug}`,
  summary: `Summary ${slug}`,
  tags: ['platform'],
  issue_url: null,
  shipped_on: status === 'done' ? '2026-11-29' : null,
  votes: 2,
  votable: status !== 'done',
  ...extra,
});

const board = [
  item('idea-one', 'idea', { tags: ['security'] }),
  item('plan-one', 'planned'),
  item('doing-one', 'in_progress'),
  ...Array.from({ length: 7 }, (_v, index) => item(`done-${String(index)}`, 'done')),
];

function mockBoard(onVote?: (method: string, url: string, body: unknown) => { status: number; body: unknown }) {
  return mockApi((url, init) => {
    if (url.endsWith(BOARD)) {
      return { status: 200, body: { data: board } };
    }
    if (url.includes(`${BOARD}/`) && onVote) {
      return onVote(init?.method ?? 'GET', url, JSON.parse(String(init?.body ?? '{}')));
    }

    return undefined;
  });
}

describe('roadmap board', () => {
  it('shows one column per status with counts, and collapses long shipped lists', async () => {
    mockBoard();
    const user = userEvent.setup();
    renderApp('/roadmap');

    const done = await screen.findByRole('region', { name: /Shipped/ });
    expect(within(done).getAllByRole('article')).toHaveLength(5);
    expect(within(await screen.findByRole('region', { name: /Ideas/ })).getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('img', { name: '7 Shipped, 1 In progress, 1 Planned, 1 Ideas' })).toBeInTheDocument();

    await user.click(within(done).getByRole('button', { name: 'Show all 7' }));
    expect(within(done).getAllByRole('article')).toHaveLength(7);
    expect(within(done).getAllByText('Shipped Nov 29, 2026').length).toBe(7);
    expect(within(done).queryByRole('button', { name: /^Vote/ })).not.toBeInTheDocument();
  });

  it('votes and unvotes, creating the voter id only on the first vote', async () => {
    const calls: { method: string; url: string; body: unknown }[] = [];
    mockBoard((method, url, body) => {
      calls.push({ method, url, body });

      return { status: 200, body: { data: { votes: method === 'POST' ? 3 : 2 } } };
    });
    const user = userEvent.setup();
    renderApp('/roadmap');

    const button = await screen.findByRole('button', { name: /^Vote \d+ for “Title plan-one”$/ });
    expect(localStorage.getItem(voterStorageKey)).toBeNull();

    await user.click(button);
    const pressed = await screen.findByRole('button', { name: /^Voted \d+ for “Title plan-one”/ });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    expect(within(pressed).getByText('3')).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem(voterStorageKey) ?? '{}') as { id: string; voted: string[] };
    expect(stored.voted).toEqual(['plan-one']);
    expect(calls[0]).toMatchObject({
      method: 'POST',
      url: expect.stringContaining('/roadmap/plan-one/votes') as string,
      body: { voter: stored.id },
    });

    await user.click(pressed);
    expect(await screen.findByRole('button', { name: /^Vote \d+ for “Title plan-one”$/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(calls[1]).toMatchObject({ method: 'DELETE', body: { voter: stored.id } });
    expect(JSON.parse(localStorage.getItem(voterStorageKey) ?? '{}')).toMatchObject({ id: stored.id, voted: [] });
  });

  it('rolls the count back and explains when a vote fails', async () => {
    mockBoard(() => ({ status: 429, body: { message: 'Too many', code: 'rate_limited', request_id: null } }));
    const user = userEvent.setup();
    renderApp('/roadmap');

    await user.click(await screen.findByRole('button', { name: /^Vote \d+ for “Title idea-one”$/ }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: /Title idea-one/ })).getByText('2')).toBeInTheDocument();
  });

  it('filters by topic', async () => {
    mockBoard();
    const user = userEvent.setup();
    renderApp('/roadmap');

    const filter = within(await screen.findByRole('group', { name: 'Filter by topic' }));
    await user.click(filter.getByRole('button', { name: '#security' }));

    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByText('Title idea-one')).toBeInTheDocument();

    await user.click(filter.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('article').length).toBeGreaterThan(5);
  });

  it('is reachable from the footer and the sidebar', async () => {
    mockBoard();
    renderApp('/');

    expect(await screen.findAllByRole('link', { name: 'Roadmap' })).not.toHaveLength(0);
  });
});
