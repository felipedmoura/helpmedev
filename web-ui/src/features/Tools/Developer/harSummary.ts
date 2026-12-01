import type { HarEntry } from './har';

/** Most requests listed: the summary travels in the URL fragment to the assistant, which holds about 6,000 characters. */
const MAX_LINES = 60;

/**
 * A compact text of a HAR file for the assistant: one line per request, slowest first, without query strings (they
 * often carry tokens) or headers. The whole file would not fit in a link and is not needed to see what is slow.
 */
export function harSummaryText(entries: readonly HarEntry[]): string {
  if (entries.length === 0) {
    return '';
  }

  const slowest = [...entries].sort((a, b) => b.time - a.time).slice(0, MAX_LINES);
  const failed = entries.filter((entry) => entry.status >= 400 || entry.status === 0).length;
  const total = entries.reduce((sum, entry) => sum + entry.transferSize, 0);
  const lines = slowest.map((entry) => {
    const path = entry.name.split('?')[0] ?? entry.name;

    return `${String(entry.status)} ${entry.method} ${entry.host}${path} ${String(Math.round(entry.time))}ms ${String(entry.transferSize)}B${entry.fromCache ? ' cached' : ''}`;
  });

  return [
    `HAR summary: ${String(entries.length)} requests, ${String(failed)} failed, ${String(total)} bytes transferred. Slowest first:`,
    ...lines,
  ].join('\n');
}
