import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const CHECK = '/api/v1/tools/tls/check';

const certificate = {
  subject: 'CN=example.com',
  issuer: 'CN=Example CA',
  not_before: '2026-10-01T00:00:00Z',
  not_after: '2027-01-01T00:00:00Z',
  days_left: 9,
  dns_names: ['example.com', 'www.example.com'],
  ip_addresses: [],
  key_type: 'ECDSA P-256',
  signature_algorithm: 'ECDSA-SHA384',
  serial: 'AB12',
  sha256: 'f'.repeat(64),
  is_ca: false,
  pem: '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n',
};

const result = {
  data: {
    host: 'example.com',
    port: 443,
    duration_ms: 180,
    error: null,
    session: { version: 'TLS 1.3', cipher_suite: 'TLS_AES_128_GCM_SHA256', alpn: 'h2', ocsp_stapled: false },
    trust: { trusted: true, hostname_matches: true, verify_error: null },
    chain: [
      certificate,
      { ...certificate, subject: 'CN=Example CA', sha256: 'e'.repeat(64), is_ca: true, days_left: 900 },
    ],
    protocols: [
      { name: 'TLS 1.0', supported: true },
      { name: 'TLS 1.1', supported: false },
      { name: 'TLS 1.2', supported: true },
      { name: 'TLS 1.3', supported: true },
    ],
  },
};

describe('TLS certificate checker', () => {
  it('sends the host and port and shows trust, protocols, findings and the chain', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(CHECK) ? { status: 200, body: result } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/tls-check');

    await user.type(await screen.findByRole('textbox', { name: 'Host' }), 'https://Example.com:8443/x');
    await user.click(screen.getByRole('button', { name: 'Check' }));

    const report = await screen.findByRole('region', { name: 'Result' });
    expect(within(report).getByText('Trusted')).toBeInTheDocument();
    expect(within(report).getByText('Covers the hostname')).toBeInTheDocument();
    expect(within(report).getByText(/still accepts TLS 1.0/)).toBeInTheDocument();
    expect(within(report).getByText('The certificate expires in 9 days. Renew it now.')).toBeInTheDocument();
    expect(within(report).getByText('TLS_AES_128_GCM_SHA256')).toBeInTheDocument();
    expect(within(report).getByText('Certificate chain (2 certificates)')).toBeInTheDocument();
    expect(within(report).getByRole('link', { name: 'Analyze this chain →' })).toHaveAttribute(
      'href',
      expect.stringContaining('/tools/certificate-chain#_i='),
    );

    const call = fetchMock.mock.calls.find(([input]) => String(input).endsWith(CHECK));
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ hostname: 'example.com', port: 8443 });
  });

  it('does not call the API for input that is not a hostname', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(CHECK) ? { status: 200, body: result } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/tls-check');

    await user.type(await screen.findByRole('textbox', { name: 'Host' }), 'user@example.com');
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText(/Enter a hostname such as example.com/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith(CHECK))).toBe(false);
  });

  it('explains a failed handshake in plain language', async () => {
    mockApi((url) =>
      url.endsWith(CHECK)
        ? {
            status: 200,
            body: {
              data: { ...result.data, error: 'blocked_address', session: null, trust: null, chain: [], protocols: [] },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/tls-check#_i=example.org');

    expect(await screen.findByRole('textbox', { name: 'Host' })).toHaveValue('example.org');
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText(/private or non-public address/)).toBeInTheDocument();
  });

  it('shows the validation message from the API', async () => {
    mockApi((url) =>
      url.endsWith(CHECK)
        ? {
            status: 422,
            body: {
              message: 'Invalid',
              code: 'validation_failed',
              errors: { hostname: ['The hostname must be a public domain name.'] },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/tls-check');

    await user.type(await screen.findByRole('textbox', { name: 'Host' }), 'intranet.local');
    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText('The hostname must be a public domain name.')).toBeInTheDocument();
  });
});
