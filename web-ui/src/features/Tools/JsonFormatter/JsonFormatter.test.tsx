import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

describe('JSON formatter', () => {
  it('formats input locally without calling the API', async () => {
    const fetchMock = mockApi(() => undefined);
    const user = userEvent.setup();
    renderApp('/tools/json-formatter');

    const input = await screen.findByRole('textbox', { name: 'JSON input' });
    fireEvent.change(input, { target: { value: '{"b":1,"a":[true]}' } });
    await user.click(screen.getByRole('checkbox', { name: 'Sort keys' }));

    expect(screen.getByRole('textbox', { name: 'Result' })).toHaveValue('{\n  "a": [\n    true\n  ],\n  "b": 1\n}');
    expect(
      fetchMock.mock.calls.every(([url]) => String(url).endsWith('/api/v1') || String(url).endsWith('/health')),
    ).toBe(true);
  });

  it('reports syntax errors with their position', async () => {
    mockApi(() => undefined);
    renderApp('/tools/json-formatter');

    fireEvent.change(await screen.findByRole('textbox', { name: 'JSON input' }), { target: { value: '{\n"a" 1}' } });

    expect(screen.getByRole('alert')).toHaveTextContent('Invalid JSON at line 2, column 5.');
    expect(screen.getByRole('textbox', { name: 'Result' })).toHaveValue('');
  });
});
