/** Extracts an IP literal from text such as "1.1.1.1", "[2606:4700::1111]:443" or "1.1.1.1:53". */
export function normalizeIpInput(value: string): string {
  const text = value
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/[/?#].*$/, '');
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(text);

  if (bracketed) {
    return (bracketed[1] ?? '').toLowerCase();
  }

  // "1.1.1.1:53" has exactly one colon; an IPv6 literal has several.
  return (text.split(':').length === 2 ? (text.split(':')[0] ?? '') : text).toLowerCase();
}
