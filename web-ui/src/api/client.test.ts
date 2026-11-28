import { ApiError, NetworkError, request } from '_api/client';
import { i18n } from '_i18n';

describe('request', () => {
  it('sends JSON with the current language and unwraps nothing', async () => {
    const fetchMock = vi.fn(async () => new Response('{"data":{"ok":true}}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await i18n.changeLanguage('fr');

    await expect(request(['v1', 'x'], { method: 'POST', body: { a: 1 } })).resolves.toEqual({ data: { ok: true } });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/x');
    expect(init.headers).toMatchObject({ 'Accept-Language': 'fr', 'Content-Type': 'application/json' });
    expect(init.body).toBe('{"a":1}');
  });

  it('throws ApiError with the error envelope', async () => {
    const body = {
      message: 'Invalid',
      code: 'validation_failed',
      request_id: 'r1',
      errors: { hostname: ['Bad host'] },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body), { status: 422 })),
    );

    const error = await request(['v1']).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldError('hostname')).toBe('Bad host');
  });

  it('accepts whitelisted error statuses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"data":{"status":"down"}}', { status: 503 })),
    );

    await expect(request(['v1', 'health'], { acceptStatuses: [503] })).resolves.toEqual({ data: { status: 'down' } });
  });

  it('wraps transport failures in NetworkError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    );

    await expect(request(['v1'])).rejects.toBeInstanceOf(NetworkError);
  });
});
