export type ResourceType = 'document' | 'script' | 'style' | 'image' | 'font' | 'fetch' | 'media' | 'other';
export const resourceTypes: readonly ResourceType[] = [
  'document',
  'fetch',
  'script',
  'style',
  'image',
  'font',
  'media',
  'other',
];

export type StatusClass = 'ok' | 'redirect' | 'client' | 'server' | 'failed';

export const timingPhases = ['blocked', 'dns', 'connect', 'ssl', 'send', 'wait', 'receive'] as const;
export type TimingPhase = (typeof timingPhases)[number];

export interface HarEntry {
  index: number;
  method: string;
  url: string;
  host: string;
  /** Path + query, or the URL for non-HTTP schemes. */
  name: string;
  status: number;
  statusText: string;
  statusClass: StatusClass;
  mimeType: string;
  type: ResourceType;
  /** Bytes on the wire (headers + body) when known, else the body size. */
  transferSize: number;
  /** Uncompressed body size. */
  contentSize: number;
  /** ms since the first request started. */
  start: number;
  time: number;
  timings: Record<TimingPhase, number>;
  fromCache: boolean;
  httpVersion?: string;
  serverIp?: string;
  requestHeaders: [string, string][];
  responseHeaders: [string, string][];
}

export interface HarSummary {
  requests: number;
  transferSize: number;
  contentSize: number;
  /** ms from the first request start to the last response end. */
  finish: number;
  onLoad?: number;
  onContentLoad?: number;
  errors: number;
  domains: string[];
  byType: { type: ResourceType; count: number; size: number }[];
}

export type HarResult =
  { ok: true; entries: HarEntry[]; summary: HarSummary } | { ok: false; error: 'json' | 'notHar' };

type Json = Record<string, unknown>;

const obj = (value: unknown): Json =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);
const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const headers = (value: unknown): [string, string][] =>
  list(value).map((header) => [str(obj(header).name), str(obj(header).value)]);

export function typeOf(mimeType: string, url: string, resourceType?: string): ResourceType {
  const hint = resourceType?.toLowerCase();

  if (hint) {
    if (hint === 'xhr' || hint === 'fetch' || hint === 'eventsource' || hint === 'websocket') {
      return 'fetch';
    }
    if (hint === 'stylesheet') {
      return 'style';
    }
    if ((['document', 'script', 'image', 'font', 'media'] as string[]).includes(hint)) {
      return hint as ResourceType;
    }
  }

  const mime = mimeType.toLowerCase();
  const path = url.split(/[?#]/)[0]?.toLowerCase() ?? '';

  if (mime.includes('html')) return 'document';
  if (mime.includes('javascript') || mime.includes('ecmascript') || path.endsWith('.js') || path.endsWith('.mjs'))
    return 'script';
  if (mime.includes('css') || path.endsWith('.css')) return 'style';
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg|ico)$/.test(path)) return 'image';
  if (mime.includes('font') || /\.(woff2?|ttf|otf)$/.test(path)) return 'font';
  if (mime.startsWith('video/') || mime.startsWith('audio/')) return 'media';
  if (mime.includes('json') || mime.includes('xml') || mime.includes('text/plain') || mime.includes('event-stream'))
    return 'fetch';

  return 'other';
}

export function statusClassOf(status: number): StatusClass {
  if (status <= 0) return 'failed';
  if (status >= 500) return 'server';
  if (status >= 400) return 'client';
  if (status >= 300) return 'redirect';

  return 'ok';
}

export function parseHar(text: string): HarResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'json' };
  }

  const log = obj(obj(parsed).log);

  if (!Array.isArray(log.entries)) {
    return { ok: false, error: 'notHar' };
  }

  const raw = list(log.entries).map(obj);
  const starts = raw.map((entry) => Date.parse(str(entry.startedDateTime)));
  const origin = Math.min(...starts.filter((value) => !Number.isNaN(value)));
  const entries = raw.map((entry, index): HarEntry => {
    const request = obj(entry.request);
    const response = obj(entry.response);
    const content = obj(response.content);
    const url = str(request.url);
    const timings = obj(entry.timings);
    let host = '';
    let name = url;

    try {
      const parsedUrl = new URL(url);

      host = parsedUrl.host;
      name = parsedUrl.protocol.startsWith('http') ? `${parsedUrl.pathname}${parsedUrl.search}` : url;
    } catch {
      // Keep the raw URL.
    }

    const status = typeof response.status === 'number' ? response.status : 0;
    const transfer = num(response._transferSize) || num(response.bodySize) + num(response.headersSize);
    const mimeType = str(content.mimeType).split(';')[0]?.trim() ?? '';

    return {
      index,
      method: str(request.method) || 'GET',
      url,
      host,
      name: name || url,
      status,
      statusText: str(response.statusText),
      statusClass: statusClassOf(status),
      mimeType,
      type: typeOf(mimeType, url, str(entry._resourceType) || undefined),
      transferSize: transfer,
      contentSize: num(content.size),
      start: Number.isNaN(starts[index] ?? NaN) || !Number.isFinite(origin) ? 0 : (starts[index] ?? 0) - origin,
      time: num(entry.time),
      timings: Object.fromEntries(timingPhases.map((phase) => [phase, num(timings[phase])])) as Record<
        TimingPhase,
        number
      >,
      fromCache: Boolean(entry.cache && Object.keys(obj(entry.cache)).length > 0 && transfer === 0) || status === 304,
      httpVersion: str(response.httpVersion) || undefined,
      serverIp: str(entry.serverIPAddress) || undefined,
      requestHeaders: headers(request.headers),
      responseHeaders: headers(response.headers),
    };
  });
  const page = obj(list(log.pages)[0]);
  const pageTimings = obj(page.pageTimings);
  const pageStart = Date.parse(str(page.startedDateTime));
  // Page timings are relative to the page start; shift them onto the entries' time axis.
  const shift = Number.isNaN(pageStart) || !Number.isFinite(origin) ? 0 : pageStart - origin;
  const byType = new Map<ResourceType, { count: number; size: number }>();

  for (const entry of entries) {
    const current = byType.get(entry.type) ?? { count: 0, size: 0 };

    byType.set(entry.type, { count: current.count + 1, size: current.size + entry.transferSize });
  }

  return {
    ok: true,
    entries,
    summary: {
      requests: entries.length,
      transferSize: entries.reduce((sum, entry) => sum + entry.transferSize, 0),
      contentSize: entries.reduce((sum, entry) => sum + entry.contentSize, 0),
      finish: entries.reduce((max, entry) => Math.max(max, entry.start + entry.time), 0),
      onLoad: num(pageTimings.onLoad) ? num(pageTimings.onLoad) + shift : undefined,
      onContentLoad: num(pageTimings.onContentLoad) ? num(pageTimings.onContentLoad) + shift : undefined,
      errors: entries.filter((entry) => ['client', 'server', 'failed'].includes(entry.statusClass)).length,
      domains: [...new Set(entries.map((entry) => entry.host).filter(Boolean))].sort(),
      byType: resourceTypes.flatMap((type) => {
        const item = byType.get(type);

        return item ? [{ type, ...item }] : [];
      }),
    },
  };
}

export interface HarFilter {
  text: string;
  type: ResourceType | '';
  status: StatusClass | 'errors' | '';
  domain: string;
}

export function filterEntries(entries: readonly HarEntry[], filter: HarFilter): HarEntry[] {
  const needle = filter.text.trim().toLowerCase();

  return entries.filter(
    (entry) =>
      (!needle || entry.url.toLowerCase().includes(needle)) &&
      (!filter.type || entry.type === filter.type) &&
      (!filter.domain || entry.host === filter.domain) &&
      (!filter.status ||
        (filter.status === 'errors'
          ? ['client', 'server', 'failed'].includes(entry.statusClass)
          : entry.statusClass === filter.status)),
  );
}

const SECRET_HEADERS =
  /^(cookie|set-cookie|authorization|proxy-authorization|x-api-key|x-auth-token|x-csrf-token|x-xsrf-token)$/i;
const SECRET_NAMES = /pass(word)?|secret|token|api[-_]?key|auth|session|signature|sig$|code$/i;
const REDACTED = '[redacted]';

/** Returns the HAR with cookies, auth headers and secret-looking query/form values replaced. Counts what changed. */
export function sanitizeHar(text: string): { text: string; replaced: number } {
  const har = JSON.parse(text) as Json;
  let replaced = 0;
  const scrubHeaders = (value: unknown) => {
    for (const header of list(value).map(obj)) {
      if (SECRET_HEADERS.test(str(header.name)) && header.value !== REDACTED) {
        header.value = REDACTED;
        replaced += 1;
      }
    }
  };
  const scrubParams = (value: unknown) => {
    for (const param of list(value).map(obj)) {
      if (SECRET_NAMES.test(str(param.name)) && param.value !== undefined && param.value !== REDACTED) {
        param.value = REDACTED;
        replaced += 1;
      }
    }
  };
  const scrubUrl = (url: string): string => {
    try {
      const parsed = new URL(url);
      let changed = false;

      for (const key of [...parsed.searchParams.keys()]) {
        if (SECRET_NAMES.test(key)) {
          parsed.searchParams.set(key, REDACTED);
          changed = true;
        }
      }

      return changed ? parsed.toString() : url;
    } catch {
      return url;
    }
  };

  for (const entry of list(obj(har.log).entries).map(obj)) {
    for (const part of [obj(entry.request), obj(entry.response)]) {
      scrubHeaders(part.headers);
      if (list(part.cookies).length > 0) {
        replaced += list(part.cookies).length;
        part.cookies = [];
      }
    }

    const request = obj(entry.request);
    const url = str(request.url);
    const cleanUrl = scrubUrl(url);

    if (cleanUrl !== url) {
      request.url = cleanUrl;
      replaced += 1;
    }
    scrubParams(request.queryString);

    const post = obj(request.postData);

    scrubParams(post.params);
    if (typeof post.text === 'string' && SECRET_NAMES.test(post.text)) {
      post.text = REDACTED;
      replaced += 1;
    }
  }

  return { text: JSON.stringify(har, null, 2), replaced };
}
