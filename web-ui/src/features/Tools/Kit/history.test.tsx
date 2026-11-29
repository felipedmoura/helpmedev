import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { historyStorageKey } from '_state/history';
import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

const stored = () =>
  JSON.parse(localStorage.getItem(historyStorageKey) ?? 'null') as {
    enabled: boolean;
    tools: Record<string, { text: string }[]>;
  } | null;

describe('input history', () => {
  it('is off until the user opts in, and then saves settled inputs and restores them', async () => {
    const user = userEvent.setup();
    renderApp('/tools/remove-accents');

    const main = within(await screen.findByRole('main'));
    await user.click(await main.findByRole('button', { name: 'History' }));
    expect(main.getByText(/History is off/)).toBeInTheDocument();
    expect(stored()).toBeNull();

    await user.click(main.getByRole('button', { name: 'Turn on' }));
    expect(stored()).toEqual({ enabled: true, tools: {} });

    fireEvent.change(main.getByRole('textbox', { name: 'Input' }), { target: { value: 'Ação rápida' } });
    await waitFor(
      () => {
        expect(stored()?.tools['remove-accents']?.[0]?.text).toBe('Ação rápida');
      },
      { timeout: 4000 },
    );

    fireEvent.change(main.getByRole('textbox', { name: 'Input' }), { target: { value: '' } });
    await user.click(main.getByRole('button', { name: 'Ação rápida' }));
    expect(main.getByRole<HTMLTextAreaElement>('textbox', { name: 'Input' }).value).toBe('Ação rápida');
  });

  it('never records the sample text, and deletes everything when turned off', async () => {
    localStorage.setItem(
      historyStorageKey,
      JSON.stringify({ enabled: true, tools: { 'remove-accents': [{ text: 'old', at: 1 }] } }),
    );
    const user = userEvent.setup();
    renderApp('/tools/remove-accents');

    const main = within(await screen.findByRole('main'));
    await new Promise((resolve) => setTimeout(resolve, 1800));
    expect(stored()?.tools['remove-accents']).toEqual([{ text: 'old', at: 1 }]);

    await user.click(main.getByRole('button', { name: 'History' }));
    await user.click(main.getByRole('button', { name: 'Turn off and delete' }));
    expect(localStorage.getItem(historyStorageKey)).toBeNull();
  });

  it('is not offered on tools whose input is a credential', async () => {
    renderApp('/tools/jwt-decoder');

    await screen.findByRole('heading', { level: 1, name: 'JWT Decoder' });
    expect(screen.queryByRole('button', { name: 'History' })).not.toBeInTheDocument();
  });

  it('can be managed from the privacy page', async () => {
    const user = userEvent.setup();
    renderApp('/privacy');

    await user.click(await screen.findByRole('checkbox', { name: 'Remember my recent inputs on this device' }));
    expect(stored()?.enabled).toBe(true);
    expect(screen.getByText(/History is on/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear stored data' }));
    expect(localStorage.getItem(historyStorageKey)).toBeNull();
  });
});
