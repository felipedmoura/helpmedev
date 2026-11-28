export type UrlEncodeMode = 'component' | 'uri';

export type UrlDecodeResult = { ok: true; output: string } | { ok: false };

export interface UrlParts {
  protocol: string;
  username: string;
  host: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  params: [string, string][];
}

/**
 * `component` escapes everything outside the unreserved set (for query values,
 * path segments); `uri` keeps URL syntax characters such as `/?#&=`.
 */
export function encodeUrl(text: string, mode: UrlEncodeMode): string {
  return mode === 'component' ? encodeURIComponent(text) : encodeURI(text);
}

/** Percent-decodes text; `plusAsSpace` follows application/x-www-form-urlencoded. */
export function decodeUrl(text: string, plusAsSpace: boolean): UrlDecodeResult {
  try {
    return { ok: true, output: decodeURIComponent(plusAsSpace ? text.replace(/\+/g, ' ') : text) };
  } catch {
    return { ok: false };
  }
}

/** Splits an absolute URL into its components, or null when it is not one. */
export function parseUrl(text: string): UrlParts | null {
  const trimmed = text.trim();

  if (!/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || !URL.canParse(trimmed)) {
    return null;
  }

  const url = new URL(trimmed);

  return {
    protocol: url.protocol,
    username: url.username,
    host: url.hostname,
    port: url.port,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    params: [...url.searchParams.entries()],
  };
}
