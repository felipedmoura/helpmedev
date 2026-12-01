import { apiTimeoutMs, apiUrl } from '_config';
import { fallbackLocale } from '_enums/Locale';
import { i18n } from '_i18n';
import type { ErrorRes } from '_types/laravel';

/** The API answered with an error status (body follows the error envelope). */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ErrorRes | null;

  constructor(status: number, body: ErrorRes | null) {
    super(body?.message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  fieldError(field: string): string | undefined {
    return this.body?.errors?.[field]?.[0];
  }
}

/** The request never got an HTTP response (offline, DNS failure, timeout). */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Network request failed', { cause });
    this.name = 'NetworkError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Non-2xx statuses whose body is still a valid payload (e.g. 503 from /health). */
  acceptStatuses?: number[];
  /** Query string parameters; undefined and empty values are omitted. A list becomes `key[]=a&key[]=b`. */
  query?: Record<string, string | number | readonly string[] | undefined>;
}

function buildUrl(path: readonly string[], query: RequestOptions['query']): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value as readonly string[]) {
        params.append(`${key}[]`, item);
      }
    } else if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }

  const search = params.toString();

  return `${apiUrl}/${path.join('/')}${search ? `?${search}` : ''}`;
}

function isErrorRes(value: unknown): value is ErrorRes {
  return typeof value === 'object' && value !== null && 'message' in value && 'code' in value;
}

export async function request<T>(path: readonly string[], options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, acceptStatuses = [], query } = options;
  const signals = [AbortSignal.timeout(apiTimeoutMs), ...(signal ? [signal] : [])];

  let response: Response;

  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: {
        Accept: 'application/json',
        'Accept-Language': i18n.resolvedLanguage ?? fallbackLocale,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.any(signals),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    throw new NetworkError(error);
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok && !acceptStatuses.includes(response.status)) {
    throw new ApiError(response.status, isErrorRes(payload) ? payload : null);
  }

  return payload as T;
}
