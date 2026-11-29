import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const REVERSE = '/api/v1/tools/dns/reverse';

const result = (names: { name: string; confirmed: boolean }[], status = 'ok') => ({
  data: { ip: '1.1.1.1', status, cached: false, duration_ms: 12, names },
});

describe('reverse DNS', () => {
  it('sends the extracted address and shows forward confirmation per name', async () => {
    const fetchMock = mockApi((url) =>
      url.endsWith(REVERSE)
        ? {
            status: 200,
            body: result([
              { name: 'one.one.one.one', confirmed: true },
              { name: 'fake.example.org', confirmed: false },
            ]),
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/reverse-dns');

    await user.type(await screen.findByRole('textbox', { name: 'IP address' }), '1.1.1.1:53');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    const list = await screen.findByRole('list', { name: 'PTR records' });
    const [first, second] = within(list).getAllByRole('listitem');
    expect(within(first as HTMLElement).getByText('Confirmed')).toBeInTheDocument();
    expect(within(second as HTMLElement).getByText('Not confirmed')).toBeInTheDocument();

    const call = fetchMock.mock.calls.find(([input]) => String(input).endsWith(REVERSE));
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ ip: '1.1.1.1' });
  });

  it('explains addresses without a PTR record and shows API validation errors', async () => {
    let status = 200;
    mockApi((url) =>
      url.endsWith(REVERSE)
        ? status === 200
          ? { status, body: result([], 'not_found') }
          : {
              status,
              body: {
                message: 'Invalid',
                code: 'validation_failed',
                errors: { ip: ['The IP address must be public.'] },
              },
            }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/reverse-dns#_i=8.8.4.4');

    expect(await screen.findByRole('textbox', { name: 'IP address' })).toHaveValue('8.8.4.4');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('No PTR record exists for this address.')).toBeInTheDocument();

    status = 422;
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('The IP address must be public.')).toBeInTheDocument();
  });
});
