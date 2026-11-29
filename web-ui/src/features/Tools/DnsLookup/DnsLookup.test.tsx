import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const LOOKUP = '/api/v1/tools/dns/lookup';

const result = {
  data: {
    hostname: 'example.com',
    cached: true,
    duration_ms: 14,
    results: [
      { type: 'A', status: 'ok', records: [{ value: '93.184.215.14', priority: null }] },
      { type: 'MX', status: 'not_found', records: [] },
    ],
  },
};

describe('DNS lookup', () => {
  it('sends the normalized hostname and renders results', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(LOOKUP) ? { status: 200, body: result } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/dns-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }, { timeout: 5000 }), ' Example.COM. ');
    await user.click(screen.getByRole('checkbox', { name: 'AAAA' }));
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    // Generous timeout: under a loaded parallel run, typing + submit + render can exceed the 1 s default.
    const table = await screen.findByRole('table', {}, { timeout: 5000 });
    expect(within(table).getByText('93.184.215.14')).toBeInTheDocument();
    expect(within(table).getByText('Not found')).toBeInTheDocument();
    expect(screen.getByText(/Resolved in 14 ms · served from cache/)).toBeInTheDocument();

    const lookupCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith(LOOKUP))!;
    expect(JSON.parse(String(lookupCall[1]?.body))).toEqual({ hostname: 'example.com', types: ['A', 'MX'] });
  });

  it('validates before calling the API', async () => {
    const fetchMock = mockApi(() => undefined);
    const user = userEvent.setup();
    renderApp('/tools/dns-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'localhost');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    expect(await screen.findByText('Enter a public domain name, such as example.com.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith(LOOKUP))).toBe(false);
  });

  it('shows server-side validation messages on the field', async () => {
    mockApi((url) =>
      url.endsWith(LOOKUP)
        ? {
            status: 422,
            body: {
              message: 'Invalid',
              code: 'validation_failed',
              request_id: null,
              errors: { hostname: ['Reserved suffix.'] },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/dns-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'printer.lan');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    expect(await screen.findByText('Reserved suffix.')).toBeInTheDocument();
  });

  it('explains rate limiting and outages', async () => {
    let status = 429;
    mockApi((url) =>
      url.endsWith(LOOKUP) ? { status, body: { message: 'x', code: 'rate_limited', request_id: null } } : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/dns-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'example.com');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('Too many requests. Wait a moment and try again.')).toBeInTheDocument();

    status = 503;
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('This service is temporarily unavailable. Try again later.')).toBeInTheDocument();
  });
});

describe('offline', () => {
  it('warns that server tools need a connection, and not client tools', async () => {
    mockApi(() => undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const dns = renderApp('/tools/dns-lookup');
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
    dns.unmount();

    renderApp('/tools/uuid-generator');
    await screen.findByRole('heading', { name: 'UUID Generator' });
    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument();
  });
});
