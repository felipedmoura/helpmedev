import { Locale } from '_enums/Locale';
import { isValidZone } from '_features/Tools/Dates/timezones';
import {
  filterEntries,
  parseHar,
  resourceTypes,
  sanitizeHar,
  type HarEntry,
  type ResourceType,
  type StatusClass,
} from '_features/Tools/Developer/har';
import { searchStatuses, statusClass } from '_features/Tools/Developer/httpStatus';
import { parseTimestamp, timestampViews } from '_features/Tools/TimestampConverter/timestamp';

import { AgentToolError, AgentToolGroup, defineAgentTool, type AgentTool } from '../contract';
import { anyOut, choice, flag, input, integer, output, short, stringOut, text } from '../schema';

const local = { group: AgentToolGroup.Developer, runtime: 'local' } as const;
const pure = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

/** Compact view of a request: never headers, which may carry cookies and tokens. */
const row = (entry: HarEntry) => ({
  index: entry.index,
  method: entry.method,
  url: entry.url,
  status: entry.status,
  type: entry.type,
  time_ms: Math.round(entry.time),
  transfer_size: entry.transferSize,
  from_cache: entry.fromCache,
});

const statusFilters = ['ok', 'redirect', 'client', 'server', 'failed', 'errors'] as const;

const harTool = defineAgentTool<
  {
    har: string;
    type?: ResourceType;
    status?: StatusClass | 'errors';
    domain: string;
    contains: string;
    limit: number;
    sanitize: boolean;
  },
  Record<string, unknown>
>({
  ...local,
  name: 'har_analyze',
  title: 'Analyze a HAR network capture',
  description:
    'Summarizes a HAR file exported from browser devtools: totals, load timings, requests per type and domain, the slowest and largest requests and every failure (4xx, 5xx, network errors), with optional filters. Headers are never returned. With sanitize true it also returns a copy with cookies, auth headers and secret-looking values replaced, safe to share.',
  webToolId: 'har-analyzer',
  inputSchema: input(
    {
      har: text('The HAR JSON.'),
      type: choice(resourceTypes, 'Keep only this resource type in entries.'),
      status: choice(statusFilters, 'Keep only this status class in entries (errors = 4xx, 5xx and failed).'),
      domain: short('Keep only this host in entries.', { default: '', maxLength: 253 }),
      contains: short('Keep only URLs containing this text.', { default: '', maxLength: 500 }),
      limit: integer('Entries returned (the rest is only counted).', 0, 500, 50),
      sanitize: flag('Also return sanitized_har, a copy without cookies, auth headers and secrets.'),
    },
    ['har'],
  ),
  outputSchema: output(
    {
      summary: anyOut(
        '{ requests, transferSize, contentSize, finish, onLoad, onContentLoad, errors, domains, byType }.',
      ),
      slowest: anyOut('Five slowest requests.'),
      largest: anyOut('Five largest transfers.'),
      errors: anyOut('Every failed request.'),
      matched: { type: 'integer', description: 'Entries after filters.' },
      entries: anyOut(
        '{ index, method, url, status, type, time_ms, transfer_size, from_cache } of the first matched entries.',
      ),
      sanitized_har: stringOut('Sanitized HAR, when sanitize is true.'),
      replaced: { type: 'integer', description: 'Values replaced by sanitize.' },
    },
    ['summary', 'slowest', 'largest', 'errors', 'matched', 'entries'],
  ),
  annotations: pure,
  examples: [
    {
      summary: 'Failures of a capture',
      input: {
        har: '{"log":{"version":"1.2","entries":[{"startedDateTime":"2026-11-29T12:00:00.000Z","time":120,"request":{"method":"GET","url":"https://example.com/api/items","headers":[]},"response":{"status":500,"statusText":"Internal Server Error","headers":[],"content":{"size":20,"mimeType":"application/json"}},"timings":{"wait":100,"receive":20}}]}}',
        status: 'errors',
      },
    },
  ],
  run: ({ har, type, status, domain, contains, limit, sanitize }) => {
    const parsed = parseHar(har);

    if (!parsed.ok) {
      throw new AgentToolError(
        parsed.error === 'json' ? 'The HAR is not valid JSON.' : 'Not a HAR file: expected log.entries.',
        'Export the capture again from the Network panel ("Save all as HAR") and pass the whole file.',
      );
    }

    const { entries, summary } = parsed;
    const matched = filterEntries(entries, { text: contains, type: type ?? '', status: status ?? '', domain });
    const failures = entries.filter((entry) => ['client', 'server', 'failed'].includes(entry.statusClass));
    const cleaned = sanitize ? sanitizeHar(har) : undefined;

    return {
      summary,
      slowest: [...entries]
        .sort((a, b) => b.time - a.time)
        .slice(0, 5)
        .map(row),
      largest: [...entries]
        .sort((a, b) => b.transferSize - a.transferSize)
        .slice(0, 5)
        .map(row),
      errors: failures.map(row),
      matched: matched.length,
      entries: matched.slice(0, limit).map(row),
      ...(cleaned ? { sanitized_har: cleaned.text, replaced: cleaned.replaced } : {}),
    };
  },
});

const timestampTool = defineAgentTool<{ value: string; time_zone: string }, Record<string, unknown>>({
  ...local,
  name: 'timestamp_convert',
  title: 'Convert a Unix timestamp or date',
  description:
    'Reads a Unix timestamp in seconds or milliseconds (12+ integer digits are read as milliseconds) or a date string such as ISO 8601 or an HTTP date, and returns it as seconds, milliseconds, ISO 8601 (UTC), HTTP date, wall-clock time in a time zone and relative time from now.',
  webToolId: 'timestamp-converter',
  inputSchema: input(
    {
      value: short('Timestamp or date, e.g. 1764417600, 1764417600000 or 2026-11-29T12:00:00Z.', {
        minLength: 1,
        maxLength: 100,
      }),
      time_zone: short('IANA zone for the local view.', { default: 'UTC', maxLength: 64 }),
    },
    ['value'],
  ),
  outputSchema: output({
    source: { type: 'string', enum: ['seconds', 'milliseconds', 'date'], description: 'How the value was read.' },
    seconds: stringOut('Unix seconds.'),
    milliseconds: stringOut('Unix milliseconds.'),
    iso: stringOut('ISO 8601 in UTC.'),
    http_date: stringOut('RFC 9110 HTTP date.'),
    local: stringOut('Wall-clock time in time_zone (English).'),
    relative: stringOut('Relative to now (English).'),
  }),
  annotations: { ...pure, idempotentHint: false },
  examples: [{ summary: 'Seconds to São Paulo time', input: { value: '1764417600', time_zone: 'America/Sao_Paulo' } }],
  run: ({ value, time_zone }) => {
    if (!isValidZone(time_zone)) {
      throw new AgentToolError(`Unknown time zone: ${time_zone}.`, 'Use an IANA name such as Europe/Paris, or UTC.', {
        code: 'invalid_input',
        details: [{ path: '/time_zone', message: 'unknown zone' }],
      });
    }

    const parsed = parseTimestamp(value);

    if (!parsed.ok) {
      throw new AgentToolError(
        'Not a timestamp or a date.',
        'Pass Unix seconds, Unix milliseconds or an ISO 8601 date.',
      );
    }

    const views = timestampViews(parsed.date, 'en-US', time_zone);

    return {
      source: parsed.source,
      seconds: views.seconds,
      milliseconds: views.milliseconds,
      iso: views.iso,
      http_date: views.rfc7231,
      local: views.local,
      relative: views.relative,
    };
  },
});

const statusTool = defineAgentTool<
  { query: string },
  { count: number; statuses: { code: number; name: string; class: string; meaning: string }[] }
>({
  ...local,
  name: 'http_status_lookup',
  title: 'Look up HTTP status codes',
  description:
    'Finds HTTP status codes by number, prefix (e.g. 42), class (e.g. 4xx) or words in the reason or meaning, with the RFC 9110 reason phrase and a one-line explanation.',
  webToolId: 'http-status-codes',
  inputSchema: input(
    {
      query: short('Code, prefix, class or words, e.g. "429", "5xx" or "redirect".', { minLength: 1, maxLength: 100 }),
    },
    ['query'],
  ),
  outputSchema: output({
    count: { type: 'integer', description: 'Matches.' },
    statuses: anyOut('{ code, name, class, meaning } per match, at most 30.'),
  }),
  annotations: pure,
  examples: [{ summary: 'What is 422', input: { query: '422' } }],
  run: ({ query }) => {
    const found = searchStatuses(query, Locale.En);

    return {
      count: found.length,
      statuses: found.slice(0, 30).map((entry) => ({
        code: entry.code,
        name: entry.name,
        class: statusClass(entry.code),
        meaning: entry.meaning.en,
      })),
    };
  },
});

export const webTools: readonly AgentTool[] = [harTool, timestampTool, statusTool];
