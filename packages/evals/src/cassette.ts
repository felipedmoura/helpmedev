import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Record/replay at the fetch level, so it works for every SDK that accepts a custom `fetch`. Entries are keyed by
 * a hash of the method, URL path and request body: the same request always replays the same response, and
 * headers (API keys included) are never written to disk.
 */
export type CassetteMode = 'live' | 'record' | 'replay';

export const LATENCY_HEADER = 'x-cassette-latency-ms';

interface Entry {
  status: number;
  contentType: string;
  body: string;
  latencyMs: number;
}

export class Cassette {
  private readonly path: string;
  private readonly mode: CassetteMode;
  private readonly entries: Record<string, Entry>;
  private dirty = false;

  constructor(path: string, mode: CassetteMode) {
    this.path = path;
    this.mode = mode;
    this.entries = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, Entry>) : {};
  }

  fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const body = request.method === 'GET' ? '' : await request.clone().text();
    const key = createHash('sha256').update(`${request.method} ${new URL(request.url).pathname}\n${canonical(body)}`).digest('hex');

    if (this.mode === 'replay') {
      const entry = this.entries[key];

      if (!entry) {
        throw new Error(`No recorded response for ${request.method} ${new URL(request.url).pathname} (${key.slice(0, 12)}). Record it first.`);
      }

      return new Response(entry.body, {
        status: entry.status,
        headers: { 'content-type': entry.contentType, [LATENCY_HEADER]: String(entry.latencyMs) },
      });
    }

    const started = performance.now();
    const response = await fetch(request);

    if (this.mode === 'record' && response.ok) {
      const text = await response.clone().text();

      this.entries[key] = {
        status: response.status,
        contentType: response.headers.get('content-type') ?? 'application/json',
        body: text,
        latencyMs: Math.round(performance.now() - started),
      };
      this.dirty = true;
    }

    return response;
  };

  save(): void {
    if (!this.dirty) {
      return;
    }

    mkdirSync(dirname(this.path), { recursive: true });
    const sorted = Object.fromEntries(Object.entries(this.entries).sort(([a], [b]) => a.localeCompare(b)));

    writeFileSync(this.path, `${JSON.stringify(sorted, null, 1)}\n`);
  }
}

/** Re-serializes JSON bodies so key order and whitespace do not change the key. */
function canonical(body: string): string {
  try {
    return JSON.stringify(sortKeys(JSON.parse(body)));
  } catch {
    return body;
  }
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }

  return value;
}
