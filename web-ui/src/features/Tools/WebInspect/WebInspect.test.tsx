import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const INSPECT = '/api/v1/tools/web/inspect';

const tls = {
  version: 'TLS 1.3',
  cipher_suite: 'TLS_AES_128_GCM_SHA256',
  trusted: true,
  verify_error: null,
  subject: 'CN=example.com',
  issuer: 'CN=R11',
  not_before: '2026-10-01T00:00:00Z',
  not_after: '2027-01-01T00:00:00Z',
  days_left: 7,
  dns_names: ['example.com'],
  key_type: 'ECDSA P-256',
  signature_algorithm: 'ECDSA-SHA384',
  serial: 'abc',
  sha256: 'f'.repeat(64),
  chain_length: 3,
};

const result = {
  data: {
    url: 'http://example.com',
    final_url: 'https://example.com/',
    duration_ms: 250,
    too_many_redirects: false,
    hops: [
      {
        url: 'http://example.com',
        status: 301,
        status_text: 'Moved Permanently',
        protocol: 'HTTP/1.1',
        duration_ms: 80,
        headers: { location: 'https://example.com/' },
        location: 'https://example.com/',
        error: null,
        tls: null,
      },
      {
        url: 'https://example.com/',
        status: 200,
        status_text: 'OK',
        protocol: 'HTTP/1.1',
        duration_ms: 170,
        headers: { 'x-frame-options': 'DENY' },
        location: null,
        error: null,
        tls,
      },
    ],
  },
};

describe('HTTP inspector', () => {
  it('sends the URL and shows the chain, certificate and missing security headers', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(INSPECT) ? { status: 200, body: result } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/http-inspector');

    await user.type(await screen.findByRole('textbox', { name: 'URL' }), 'example.com');
    await user.click(screen.getByRole('button', { name: 'Inspect' }));

    const report = await screen.findByRole('region', { name: 'Final URL' });
    expect(within(report).getByText('301 Moved Permanently')).toBeInTheDocument();
    expect(within(report).getByText('200 OK')).toBeInTheDocument();
    expect(within(report).getByText('Expires soon')).toBeInTheDocument();
    expect(within(report).getByText(/content-security-policy/)).toBeInTheDocument();
    expect(within(report).getByText('7 days left')).toBeInTheDocument();

    const call = fetchMock.mock.calls.find(([input]) => String(input).endsWith(INSPECT));
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ url: 'example.com' });
  });

  it('shows failures of a hop in plain language', async () => {
    mockApi((url) =>
      url.endsWith(INSPECT)
        ? {
            status: 200,
            body: {
              data: {
                ...result.data,
                hops: [{ ...result.data.hops[0], status: null, status_text: null, error: 'blocked_address' }],
              },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/http-inspector#_i=example.org');

    expect(await screen.findByRole('textbox', { name: 'URL' })).toHaveValue('example.org');
    await user.click(screen.getByRole('button', { name: 'Inspect' }));

    expect(await screen.findByText(/private or non-public address/)).toBeInTheDocument();
  });

  it('shows the validation message from the API', async () => {
    mockApi((url) =>
      url.endsWith(INSPECT)
        ? {
            status: 422,
            body: {
              message: 'Invalid',
              code: 'validation_failed',
              errors: { url: ['The URL must be a public web address.'] },
            },
          }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/http-inspector');

    await user.type(await screen.findByRole('textbox', { name: 'URL' }), 'http://10.0.0.1');
    await user.click(screen.getByRole('button', { name: 'Inspect' }));

    expect(await screen.findByText('The URL must be a public web address.')).toBeInTheDocument();
  });
});
