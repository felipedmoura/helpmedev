/** A small synthetic page load: document, assets, API calls, a redirect and two failures. */
const T0 = Date.parse('2026-11-29T12:00:00.000Z');

type Row = [
  offset: number,
  method: string,
  url: string,
  status: number,
  mime: string,
  size: number,
  wait: number,
  receive: number,
  type: string,
];

const rows: Row[] = [
  [0, 'GET', 'https://shop.example.com/', 200, 'text/html', 18_400, 182, 14, 'document'],
  [210, 'GET', 'https://shop.example.com/assets/app.4f2c.js', 200, 'application/javascript', 412_800, 38, 96, 'script'],
  [212, 'GET', 'https://shop.example.com/assets/app.9a1b.css', 200, 'text/css', 46_200, 31, 12, 'stylesheet'],
  [215, 'GET', 'https://fonts.example.net/inter-var.woff2', 200, 'font/woff2', 98_300, 44, 30, 'font'],
  [360, 'GET', 'https://api.example.com/v1/session?token=abc123', 401, 'application/json', 220, 61, 1, 'fetch'],
  [362, 'GET', 'https://api.example.com/v1/products?page=1', 200, 'application/json', 24_900, 1_240, 18, 'fetch'],
  [365, 'GET', 'https://cdn.example.com/img/hero.avif', 200, 'image/avif', 186_000, 52, 120, 'image'],
  [366, 'GET', 'https://cdn.example.com/img/logo.svg', 304, 'image/svg+xml', 0, 22, 0, 'image'],
  [370, 'GET', 'https://shop.example.com/old-promo', 301, 'text/html', 310, 24, 1, 'other'],
  [1_650, 'POST', 'https://api.example.com/v1/cart', 500, 'application/json', 180, 2_310, 2, 'fetch'],
  [1_700, 'GET', 'https://analytics.example.org/collect?v=2', 0, '', 0, 0, 0, 'other'],
];

export const HAR_SAMPLE = JSON.stringify(
  {
    log: {
      version: '1.2',
      creator: { name: 'HelpMeDev sample', version: '1' },
      pages: [
        {
          startedDateTime: new Date(T0).toISOString(),
          id: 'page_1',
          title: 'https://shop.example.com/',
          pageTimings: { onContentLoad: 640, onLoad: 980 },
        },
      ],
      entries: rows.map(([offset, method, url, status, mime, size, wait, receive, type]) => ({
        pageref: 'page_1',
        startedDateTime: new Date(T0 + offset).toISOString(),
        time: status === 0 ? 0 : 1 + wait + receive + (offset === 0 ? 46 : 0),
        _resourceType: type,
        request: {
          method,
          url,
          httpVersion: 'h2',
          headers: [
            { name: 'accept', value: '*/*' },
            ...(url.includes('api.') ? [{ name: 'authorization', value: 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.sig' }] : []),
          ],
          cookies: url.includes('shop.') ? [{ name: 'sid', value: 's3cr3t' }] : [],
          queryString: [],
          headersSize: -1,
          bodySize: method === 'POST' ? 42 : 0,
          ...(method === 'POST' && { postData: { mimeType: 'application/json', text: '{"sku":"A-1","qty":2}' } }),
        },
        response: {
          status,
          statusText: '',
          httpVersion: 'h2',
          headers: [{ name: 'content-type', value: mime }],
          cookies: [],
          content: {
            size: Math.round(size * (mime.includes('javascript') || mime.includes('css') ? 3.2 : 1)),
            mimeType: mime,
          },
          redirectURL: status === 301 ? 'https://shop.example.com/promo' : '',
          headersSize: -1,
          bodySize: size,
          _transferSize: size ? size + 300 : 0,
        },
        cache: {},
        timings: {
          blocked: 1,
          dns: offset === 0 ? 12 : -1,
          connect: offset === 0 ? 34 : -1,
          ssl: offset === 0 ? 22 : -1,
          send: 0,
          wait,
          receive,
        },
        ...(status !== 0 && { serverIPAddress: '93.184.215.14' }),
      })),
    },
  },
  null,
  2,
);
