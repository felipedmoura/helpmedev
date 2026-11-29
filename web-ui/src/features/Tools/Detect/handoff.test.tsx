import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('smart paste', () => {
  it('offers the right tool for pasted text and opens it prefilled', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.keyboard('{Control>}k{/Control}');
    const box = await screen.findByRole('combobox', { name: 'Command palette' });
    fireEvent.paste(box, { clipboardData: { getData: () => '{\n  "id": 7,\n  "name": "Ada"\n}' } });

    const option = await screen.findByRole('option', { name: /Open with this text · JSON Formatter/ });
    await user.click(option);

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'JSON input' });
    expect(input.value).toBe('{\n  "id": 7,\n  "name": "Ada"\n}');
  });

  it('stays quiet for ordinary searches', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox', { name: 'Command palette' }), 'json');

    expect(screen.queryByText('Detected in your text')).not.toBeInTheDocument();
  });
});

describe('send to', () => {
  it('opens another tool with the output of this one', async () => {
    const user = userEvent.setup();
    renderApp('/tools/base64#_i=%7B%22a%22%3A1%7D');

    const sendTo = await screen.findByRole('combobox', { name: 'Send to…' });
    await user.click(sendTo);
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'JSON Formatter' }));

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'JSON input' });
    expect(input.value).toBe('eyJhIjoxfQ==');
  });
});
