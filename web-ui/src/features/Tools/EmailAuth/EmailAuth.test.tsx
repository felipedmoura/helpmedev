import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const LOOKUP = '/api/v1/tools/dns/lookup';

const txt = (hostname: string, values: string[]) => ({
  data: {
    hostname,
    cached: false,
    duration_ms: 5,
    results: [
      {
        type: 'TXT',
        status: values.length > 0 ? 'ok' : 'not_found',
        records: values.map((value) => ({ value, priority: null })),
      },
    ],
  },
});

describe('email authentication check', () => {
  it('looks up SPF, DMARC and DKIM records and explains them', async () => {
    const records: Record<string, string[]> = {
      'example.org': ['v=spf1 include:_spf.example.net -all'],
      '_dmarc.example.org': ['v=DMARC1; p=none'],
      'default._domainkey.example.org': [`v=DKIM1; k=rsa; p=${'A'.repeat(392)}`],
    };
    const fetchMock = mockApi((url, init) => {
      if (!url.endsWith(LOOKUP)) {
        return undefined;
      }

      const { hostname } = JSON.parse(String(init?.body)) as { hostname: string };

      return { status: 200, body: txt(hostname, records[hostname] ?? []) };
    });
    const user = userEvent.setup();
    renderApp('/tools/email-auth-check');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'Ana@Example.org');
    await user.click(screen.getByRole('button', { name: 'Check domain' }));

    const spf = await screen.findByRole('region', { name: 'SPF' });
    expect(within(spf).getByText(/Ends with -all/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'DMARC' })).getByText(/p=none: monitoring only/),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'DKIM · default' })).getByText(/RSA 2048 bits or more/),
    ).toBeInTheDocument();

    const hosts = fetchMock.mock.calls
      .filter(([input]) => String(input).endsWith(LOOKUP))
      .map(([, init]) => (JSON.parse(String(init?.body)) as { hostname: string }).hostname);

    expect(hosts.slice(0, 3)).toEqual(['example.org', '_dmarc.example.org', 'default._domainkey.example.org']);
  });

  it('rejects an invalid domain without calling the API', async () => {
    const fetchMock = mockApi(() => undefined);
    const user = userEvent.setup();
    renderApp('/tools/email-auth-check');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'not a domain');
    await user.click(screen.getByRole('button', { name: 'Check domain' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('valid public domain');
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith(LOOKUP))).toBe(false);
  });
});
