import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const FILES = '/api/v1/tools/web/files';

const file = (name: string, path: string, extra: Record<string, unknown> = {}) => ({
  name,
  path,
  final_url: `https://example.com${path}`,
  status: 200,
  content_type: 'text/plain',
  bytes: 10,
  truncated: false,
  body: null,
  error: null,
  duration_ms: 20,
  ...extra,
});

const result = {
  data: {
    origin: 'https://example.com',
    duration_ms: 300,
    files: [
      file('home', '/', {
        content_type: 'text/html',
        body: '<html lang="en"><head><title>Example Domain</title><script>window.__pwned = true</script></head><body><h1>Hi</h1></body></html>',
      }),
      file('robots', '/robots.txt', {
        body: 'User-agent: *\nDisallow: /admin\nSitemap: https://example.com/sitemap.xml\n',
      }),
      file('sitemap', '/sitemap.xml', {
        content_type: 'application/xml',
        body: '<urlset><url><loc>https://example.com/a</loc></url><url><loc>javascript:alert(1)</loc></url></urlset>',
      }),
      file('security', '/.well-known/security.txt', { status: 404, body: null }),
      file('llms', '/llms.txt', { status: null, final_url: null, error: 'timeout', content_type: null, bytes: 0 }),
    ],
  },
};

describe('site files reader', () => {
  it('sends the URL and shows what each file says, as text', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(FILES) ? { status: 200, body: result } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/site-files');

    await user.type(await screen.findByRole('textbox', { name: 'Site URL' }), 'example.com');
    await user.click(screen.getByRole('button', { name: 'Read files' }));

    const report = await screen.findByRole('region', { name: 'Result' });
    expect(within(report).getByText('3 of 5 files found · 300 ms')).toBeInTheDocument();
    expect(within(report).getByText('Example Domain (14)')).toBeInTheDocument();
    expect(within(report).getByText('/admin')).toBeInTheDocument();
    expect(within(report).getByText('Sitemap with 2 URLs')).toBeInTheDocument();
    // Third-party URLs are shown as text, never as links.
    expect(within(report).getByText('javascript:alert(1)')).toBeInTheDocument();
    expect(within(report).queryByRole('link')).toBeNull();
    expect(within(report).getByText(/Not found \(404\)/)).toBeInTheDocument();
    expect(within(report).getByText('The server took too long to answer.')).toBeInTheDocument();
    expect(within(report).getByText(/No meta description/)).toBeInTheDocument();
    expect(within(report).getByText(/No security.txt/)).toBeInTheDocument();
    expect((window as unknown as Record<string, unknown>).__pwned).toBeUndefined();

    const call = fetchMock.mock.calls.find(([input]) => String(input).endsWith(FILES));
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ url: 'example.com' });
  });

  it('shows the validation message from the API', async () => {
    mockApi((url) =>
      url.endsWith(FILES)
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
    renderApp('/tools/site-files');

    await user.type(await screen.findByRole('textbox', { name: 'Site URL' }), 'http://10.0.0.1');
    await user.click(screen.getByRole('button', { name: 'Read files' }));

    expect(await screen.findByText('The URL must be a public web address.')).toBeInTheDocument();
  });
});
