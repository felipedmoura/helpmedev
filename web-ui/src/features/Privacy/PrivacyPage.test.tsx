import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

import { localStorageKeys } from './privacy-data';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('privacy page', () => {
  it('is linked from the footer and lists what is stored', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.click(await screen.findByRole('link', { name: 'Privacy details' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy and your data' })).toBeInTheDocument();
    for (const { key } of localStorageKeys) {
      expect(screen.getByText(key)).toBeInTheDocument();
    }
  });

  it('clears every stored key on request', async () => {
    const user = userEvent.setup();

    for (const { key } of localStorageKeys) {
      localStorage.setItem(key, 'x');
    }
    localStorage.setItem('unrelated', 'keep');
    renderApp('/privacy');

    await user.click(await screen.findByRole('button', { name: 'Clear stored data' }));

    expect(await screen.findByText('Stored data removed from this browser.')).toBeInTheDocument();
    for (const { key } of localStorageKeys) {
      expect(localStorage.getItem(key)).toBeNull();
    }
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });
});
