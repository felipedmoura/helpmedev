import { DownloadError, isModelCached, loadModelFiles } from './download';
import { modelCacheName, modelDownloads } from './model';

/** One tiny file per download entry would not match the real sizes, so the test swaps the descriptions. */
vi.mock('./model', async (original) => {
  const actual = await original<Record<string, unknown>>();
  const bytes = new TextEncoder().encode('hello');

  return {
    ...actual,
    modelDownloads: [
      {
        url: '/models/test/a.bin',
        file: {
          path: 'a.bin',
          size: bytes.length,
          sha256: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
        },
      },
    ],
  };
});

const stores = new Map<string, Map<string, ArrayBuffer>>();

beforeEach(() => {
  stores.clear();
  vi.stubGlobal('caches', {
    open: (name: string) => {
      const store = stores.get(name) ?? new Map<string, ArrayBuffer>();

      stores.set(name, store);

      return Promise.resolve({
        match: (url: string) => Promise.resolve(store.has(url) ? new Response(store.get(url)) : undefined),
        put: async (url: string, response: Response) => {
          store.set(url, await response.arrayBuffer());
        },
      });
    },
    delete: (name: string) => Promise.resolve(stores.delete(name)),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const respond = (body: string, status = 200) => new Response(body, { status });

describe('loadModelFiles', () => {
  it('downloads from this site only, verifies the hash and keeps the file', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(respond('hello')));

    vi.stubGlobal('fetch', fetchMock);

    const progress = vi.fn();
    const files = await loadModelFiles(progress);

    expect(new TextDecoder().decode(files.get('/models/test/a.bin'))).toBe('hello');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toEqual(['/models/test/a.bin', { credentials: 'omit', cache: 'no-store' }]);
    expect(progress).toHaveBeenLastCalledWith(5, 5);
    expect(stores.get(modelCacheName)?.has('/models/test/a.bin')).toBe(true);
    expect(modelDownloads).toHaveLength(1);
  });

  it('reads from the cache without touching the network the second time', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(respond('hello'))),
    );
    await loadModelFiles(vi.fn());

    const second = vi.fn(() => Promise.reject(new Error('offline')));

    vi.stubGlobal('fetch', second);
    await expect(loadModelFiles(vi.fn())).resolves.toBeDefined();
    expect(second).not.toHaveBeenCalled();
    await expect(isModelCached()).resolves.toBe(true);
  });

  it('discards a file whose hash differs and never caches it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(respond('HELLO'))),
    );

    await expect(loadModelFiles(vi.fn())).rejects.toMatchObject({ reason: 'integrity' });
    expect(stores.get(modelCacheName)?.size ?? 0).toBe(0);
  });

  it('rejects a file bigger than announced', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(respond('hello world'))),
    );

    await expect(loadModelFiles(vi.fn())).rejects.toMatchObject({ reason: 'integrity' });
  });

  it('reports a deployment without the model and a network failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(respond('', 404))),
    );
    await expect(loadModelFiles(vi.fn())).rejects.toMatchObject({ reason: 'unavailable' });

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('failed'))),
    );
    await expect(loadModelFiles(vi.fn())).rejects.toBeInstanceOf(DownloadError);
    await expect(loadModelFiles(vi.fn())).rejects.toMatchObject({ reason: 'network' });
  });
});
