import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const RDAP = '/api/v1/tools/domain/rdap';

const found = {
  outcome: 'found',
  domain: 'example.com',
  cached: false,
  registrar: 'Example Registrar, Inc.',
  status: ['client transfer prohibited', 'weird status'],
  registered_at: '1995-08-14T04:00:00Z',
  expires_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
  updated_at: '2026-08-14T07:01:38Z',
  nameservers: ['a.iana-servers.net'],
  dnssec: true,
  source: 'rdap.verisign.com',
};

describe('domain registration lookup', () => {
  it('sends the host extracted from the input and shows registrar, expiry and status', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(RDAP) ? { status: 200, body: { data: found } } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/domain-rdap');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'https://www.Example.com/page');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    const card = await screen.findByRole('region', { name: 'example.com' });
    expect(within(card).getByText('Example Registrar, Inc.')).toBeInTheDocument();
    expect(within(card).getByText('Expires in 10 days')).toBeInTheDocument();
    expect(within(card).getByText(/Transfer lock/)).toBeInTheDocument();
    expect(within(card).getByText('weird status')).toBeInTheDocument();
    expect(within(card).getByText('Signed')).toBeInTheDocument();

    const call = fetchMock.mock.calls.find(([input]) => String(input).endsWith(RDAP));
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ hostname: 'example.com' });
  });

  it('explains unregistered domains and unsupported TLDs', async () => {
    let outcome = 'not_registered';
    mockApi((url) =>
      url.endsWith(RDAP)
        ? {
            status: 200,
            body: {
              data: {
                ...found,
                outcome,
                domain: 'free-name.com',
                registrar: null,
                status: [],
                nameservers: [],
                expires_at: null,
              },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/domain-rdap');

    await user.type(await screen.findByRole('textbox', { name: 'Domain' }), 'free-name.com');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText(/does not appear to be registered/)).toBeInTheDocument();

    outcome = 'unsupported_tld';
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText(/does not offer RDAP/)).toBeInTheDocument();
  });
});
