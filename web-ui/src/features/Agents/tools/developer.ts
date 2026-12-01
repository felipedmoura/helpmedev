import { viewIn, fromZonedTime, isValidZone } from '_features/Tools/Dates/timezones';
import { contrastRatio, formatColors, parseColor, wcagLevels } from '_features/Tools/Developer/color';
import { explainField, nextRuns, parseCron, type CronSchedule } from '_features/Tools/Developer/cron';
import { curlTargets, parseCurl, renderCurl, type CurlTarget } from '_features/Tools/Developer/curl';
import { composeToRun, runToCompose } from '_features/Tools/Developer/docker';
import { parseExplain } from '_features/Tools/Developer/explain';
import { ksuid, nanoId, ulid } from '_features/Tools/Developer/ids';
import { parseCreateTable } from '_features/Tools/Developer/laravel/ddl';
import { tableFromJson } from '_features/Tools/Developer/laravel/fromJson';
import { generateAll } from '_features/Tools/Developer/laravel/generate';
import { filterLogs, logLevels, parseLogs, topMessages, type LogLevel } from '_features/Tools/Developer/logs';
import { cidr } from '_features/Tools/Developer/network';
import { parseInBase, toBase } from '_features/Tools/Developer/numbers';
import { analyze, type Dialect } from '_features/Tools/Developer/semver';
import { markdownToHtml } from '_features/Tools/Markdown/html';
import { generateUuids } from '_features/Tools/UuidGenerator/uuid';

import { AgentToolError, AgentToolGroup, defineAgentTool, type AgentTool } from '../contract';
import { anyOut, choice, flag, input, integer, isoDate, list, output, short, stringOut, text } from '../schema';

const local = { group: AgentToolGroup.Developer, runtime: 'local' } as const;
const pure = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

const cronFields = [
  'minute',
  'hour',
  'dayOfMonth',
  'month',
  'dayOfWeek',
] as const satisfies readonly (keyof CronSchedule)[];

const cronTool = defineAgentTool<{ expression: string; count: number; from?: string }, Record<string, unknown>>({
  ...local,
  name: 'cron_explain',
  title: 'Explain a cron expression',
  description:
    'Parses a 5-field cron expression (names like MON/JAN and @daily/@hourly aliases accepted), describes each field and lists the next run times. Runs are computed in the time zone of the machine running the tool (reported as time_zone) and returned in UTC ISO 8601.',
  webToolId: 'cron-explainer',
  inputSchema: input(
    {
      expression: short('The cron expression, e.g. "*/15 9-17 * * 1-5".', { minLength: 1, maxLength: 200 }),
      count: integer('Number of next runs.', 1, 50, 5),
      from: short('Start instant, ISO 8601. Defaults to now.', { format: 'date-time', maxLength: 40 }),
    },
    ['expression'],
  ),
  outputSchema: output({
    fields: anyOut('Per field: { source, kind (any|step|range|list|single), from, to, step, list }.'),
    next_runs: anyOut('Next run instants, UTC ISO 8601.'),
    time_zone: stringOut('IANA zone used for the schedule.'),
  }),
  annotations: { ...pure, idempotentHint: false },
  examples: [{ summary: 'Every 15 minutes in business hours', input: { expression: '*/15 9-17 * * 1-5', count: 3 } }],
  run: ({ expression, count, from }) => {
    const parsed = parseCron(expression);
    const start = from === undefined ? new Date() : new Date(from);

    if (Number.isNaN(start.getTime())) {
      throw new AgentToolError('`from` is not a valid date.', 'Use ISO 8601 or omit it.');
    }
    if (!parsed.ok) {
      throw new AgentToolError(
        `Invalid cron expression (${parsed.error}).`,
        parsed.error === 'fields'
          ? 'Use exactly 5 fields: minute hour day-of-month month day-of-week.'
          : 'Check each field: values, ranges (a-b), steps (*/n) and lists (a,b).',
      );
    }

    return {
      fields: Object.fromEntries(
        cronFields.map((field) => [
          field,
          { source: parsed.schedule[field].source, ...explainField(parsed.schedule[field]) },
        ]),
      ),
      next_runs: nextRuns(parsed.schedule, start, count).map((date) => date.toISOString()),
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  },
});

const cidrTool = defineAgentTool<{ cidr: string }, Record<string, unknown>>({
  ...local,
  name: 'cidr_calculate',
  title: 'Calculate an IPv4/IPv6 subnet',
  description:
    'Computes network, broadcast, mask, wildcard, first/last host and address counts of an IPv4 or IPv6 CIDR block (address/prefix). Counts are strings because IPv6 counts exceed 64 bits.',
  webToolId: 'cidr-calculator',
  inputSchema: input(
    { cidr: short('Address and prefix, e.g. 10.0.0.0/22 or 2001:db8::/48.', { minLength: 3, maxLength: 64 }) },
    ['cidr'],
  ),
  outputSchema: output({
    version: { type: 'integer', enum: [4, 6], description: 'IP version.' },
    network: stringOut('Network address.'),
    mask: stringOut('Netmask.'),
    first_host: stringOut('First usable host.'),
    last_host: stringOut('Last usable host.'),
    total: stringOut('Addresses in the block.'),
    usable: stringOut('Usable host addresses.'),
    prefix: { type: 'integer', description: 'Prefix length.' },
  }),
  annotations: pure,
  examples: [{ summary: 'A /22', input: { cidr: '192.168.10.37/22' } }],
  run: ({ cidr: value }) => {
    const info = cidr(value);

    if (!info) {
      throw new AgentToolError(
        'Not a valid address/prefix.',
        'Use an IPv4 or IPv6 address followed by /prefix (0-32 or 0-128).',
      );
    }

    return {
      version: info.version,
      network: info.network,
      ...(info.broadcast ? { broadcast: info.broadcast } : {}),
      mask: info.mask,
      ...(info.wildcard ? { wildcard: info.wildcard } : {}),
      first_host: info.firstHost,
      last_host: info.lastHost,
      total: info.total.toString(),
      usable: info.usable.toString(),
      prefix: info.prefix,
    };
  },
});

const semverTool = defineAgentTool<
  { range: string; versions: string[]; dialect: Dialect; include_prerelease: boolean },
  Record<string, unknown>
>({
  ...local,
  name: 'semver_check',
  title: 'Check versions against a semver range',
  description:
    'Tells which versions satisfy an npm or Composer constraint (^, ~, x-ranges, hyphen ranges, ||, prereleases) and the highest match. Use it to answer "will composer/npm install this version?" without running a package manager.',
  webToolId: 'semver-calculator',
  inputSchema: input(
    {
      range: short('The constraint, e.g. "^1.2 || ~2.0.3".', { minLength: 1, maxLength: 500 }),
      versions: list({ type: 'string', maxLength: 100 }, 'Versions to test.', 1000),
      dialect: choice(['npm', 'composer'] as const, 'Constraint syntax.', 'npm'),
      include_prerelease: flag('Let prereleases match outside their own tuple.'),
    },
    ['range', 'versions'],
  ),
  outputSchema: output(
    {
      range: stringOut('The range in normalized interval notation.'),
      matching: anyOut('Versions that satisfy it.'),
      failing: anyOut('Versions that do not.'),
      invalid: anyOut('Strings that are not versions.'),
      highest: stringOut('Highest matching version.'),
    },
    ['range', 'matching', 'failing', 'invalid'],
  ),
  annotations: pure,
  examples: [
    { summary: 'Composer caret', input: { range: '^8.1', versions: ['8.0.9', '8.3.0', '9.0.0'], dialect: 'composer' } },
  ],
  run: ({ range, versions, dialect, include_prerelease }) => {
    const result = analyze(range, versions, dialect, include_prerelease);

    if ('error' in result) {
      throw new AgentToolError(`Invalid range: ${result.error}`, 'Check the constraint syntax for the chosen dialect.');
    }

    return { ...result };
  },
});

const dockerTool = defineAgentTool<
  { input: string; direction: 'run_to_compose' | 'compose_to_run' },
  { output: string; skipped: string[] }
>({
  ...local,
  name: 'docker_convert',
  title: 'Convert docker run ⇄ Compose',
  description:
    'Converts a `docker run` command into a Compose service, or each service of a Compose file into `docker run` commands. Flags without an equivalent are listed in skipped instead of being dropped silently.',
  webToolId: 'docker-compose-converter',
  inputSchema: input(
    {
      input: text('The docker run command or the Compose YAML.', { maxLength: 200_000 }),
      direction: choice(['run_to_compose', 'compose_to_run'] as const, 'Conversion direction.'),
    },
    ['input', 'direction'],
  ),
  outputSchema: output({ output: stringOut('The converted text.'), skipped: anyOut('Options with no equivalent.') }),
  annotations: pure,
  examples: [
    {
      summary: 'nginx container',
      input: { input: 'docker run -d -p 8080:80 --name web nginx:1.27', direction: 'run_to_compose' },
    },
  ],
  run: ({ input: source, direction }) => {
    const result = direction === 'run_to_compose' ? runToCompose(source) : composeToRun(source);

    if (!result.ok) {
      throw new AgentToolError(
        `Cannot convert (${result.error}).`,
        direction === 'run_to_compose'
          ? 'Pass one full `docker run … image` command.'
          : 'Pass a Compose file with a services: map.',
      );
    }

    return { output: result.output, skipped: result.skipped };
  },
});

const curlTool = defineAgentTool<
  { command: string; target: CurlTarget },
  { code: string; request: Record<string, unknown> }
>({
  ...local,
  name: 'curl_convert',
  title: 'Convert a cURL command to code',
  description:
    'Parses a cURL command (method, headers, body, basic auth, -k) and renders the same request as fetch, axios, Python requests, Laravel Http (php) or Go net/http.',
  webToolId: 'curl-converter',
  inputSchema: input(
    {
      command: text('The curl command.', { maxLength: 100_000 }),
      target: choice(curlTargets, 'Language/library.', 'fetch'),
    },
    ['command'],
  ),
  outputSchema: output({
    code: stringOut('Generated code.'),
    request: anyOut('The parsed request { url, method, headers, body, user, insecure }.'),
  }),
  annotations: pure,
  examples: [
    {
      summary: 'POST to Python',
      input: {
        command: "curl -X POST https://api.example.com/items -H 'Content-Type: application/json' -d '{\"a\":1}'",
        target: 'python',
      },
    },
  ],
  run: ({ command, target }) => {
    const parsed = parseCurl(command);

    if (!parsed.ok) {
      throw new AgentToolError(
        `Cannot parse the command (${parsed.error}).`,
        'Pass a complete curl command with a URL; close every quote.',
      );
    }

    return { code: renderCurl(parsed.request, target), request: { ...parsed.request } };
  },
});

const colorTool = defineAgentTool<{ color: string; background?: string }, Record<string, unknown>>({
  ...local,
  name: 'color_convert',
  title: 'Convert colors and check contrast',
  description:
    'Converts a CSS color (hex, rgb(), hsl() or oklch()) to hex, rgb, hsl and oklch; with a background, also returns the WCAG 2 contrast ratio and AA/AAA results.',
  webToolId: 'color-converter',
  inputSchema: input(
    {
      color: short('Foreground CSS color.', { minLength: 1, maxLength: 100 }),
      background: short('Background CSS color, for contrast.', { maxLength: 100 }),
    },
    ['color'],
  ),
  outputSchema: output(
    {
      hex: stringOut('Hex.'),
      rgb: stringOut('rgb().'),
      hsl: stringOut('hsl().'),
      oklch: stringOut('oklch().'),
      contrast: anyOut('{ ratio, aa_normal, aa_large, aaa_normal, aaa_large } when a background is given.'),
    },
    ['hex', 'rgb', 'hsl', 'oklch'],
  ),
  annotations: pure,
  examples: [{ summary: 'Text on white', input: { color: '#6b7280', background: '#ffffff' } }],
  run: ({ color, background }) => {
    const foreground = parseColor(color);
    const back = background === undefined ? undefined : parseColor(background);

    if (!foreground || back === null) {
      throw new AgentToolError(
        `Unrecognized color: ${!foreground ? color : String(background)}.`,
        'Use a CSS color such as #1e40af, rgb(30 64 175), hsl(220 70% 40%) or oklch(…).',
      );
    }

    const ratio = back ? contrastRatio(foreground, back) : undefined;
    const levels = ratio === undefined ? undefined : wcagLevels(ratio);

    return {
      ...formatColors(foreground),
      ...(ratio !== undefined && levels
        ? {
            contrast: {
              ratio: Number(ratio.toFixed(2)),
              aa_normal: levels.aaNormal,
              aa_large: levels.aaLarge,
              aaa_normal: levels.aaaNormal,
              aaa_large: levels.aaaLarge,
            },
          }
        : {}),
    };
  },
});

const baseTool = defineAgentTool<
  { value: string; from_base: number; to_base: number },
  { output: string; decimal: string }
>({
  ...local,
  name: 'number_base_convert',
  title: 'Convert number bases',
  description:
    'Converts an integer of any size between bases 2 and 36 (sign, 0x/0b/0o prefixes and _ separators accepted).',
  webToolId: 'base-converter',
  inputSchema: input(
    {
      value: short('The number.', { minLength: 1, maxLength: 4096 }),
      from_base: integer('Base of value.', 2, 36, 10),
      to_base: integer('Target base.', 2, 36, 16),
    },
    ['value'],
  ),
  outputSchema: output({ output: stringOut('The number in to_base.'), decimal: stringOut('The number in base 10.') }),
  annotations: pure,
  examples: [{ summary: 'Hex to binary', input: { value: '0xff', from_base: 16, to_base: 2 } }],
  run: ({ value, from_base, to_base }) => {
    const parsed = parseInBase(value, from_base);

    if (parsed === null) {
      throw new AgentToolError(
        `"${value}" is not a base-${String(from_base)} integer.`,
        'Check the digits allowed for that base.',
      );
    }

    return { output: toBase(parsed, to_base), decimal: parsed.toString() };
  },
});

const idKinds = ['uuid_v4', 'uuid_v7', 'ulid', 'nanoid', 'ksuid'] as const;
type IdKind = (typeof idKinds)[number];

const makeId: Record<IdKind, () => string> = {
  uuid_v4: () => generateUuids('v4', 1, { uppercase: false, hyphens: true })[0] ?? '',
  uuid_v7: () => generateUuids('v7', 1, { uppercase: false, hyphens: true })[0] ?? '',
  ulid: () => ulid(),
  nanoid: () => nanoId(),
  ksuid: () => ksuid(),
};

const idTool = defineAgentTool<{ kind: IdKind; count: number }, { ids: string[] }>({
  ...local,
  name: 'id_generate',
  title: 'Generate unique ids',
  description:
    'Generates cryptographically random identifiers: UUID v4, time-ordered UUID v7, ULID, NanoID (21 chars) or KSUID. v7, ULID and KSUID sort by creation time.',
  webToolId: 'uuid-generator',
  inputSchema: input({
    kind: choice(idKinds, 'Identifier format.', 'uuid_v4'),
    count: integer('How many.', 1, 500, 1),
  }),
  outputSchema: output({ ids: anyOut('The identifiers.') }),
  annotations: { ...pure, idempotentHint: false },
  examples: [{ summary: 'Three UUID v7', input: { kind: 'uuid_v7', count: 3 } }],
  run: ({ kind, count }) => ({ ids: Array.from({ length: count }, makeId[kind]) }),
});

const explainTool = defineAgentTool<{ plan: string; limit: number }, Record<string, unknown>>({
  ...local,
  name: 'postgres_explain_analyze',
  title: 'Analyze a PostgreSQL EXPLAIN plan',
  description:
    'Reads EXPLAIN or EXPLAIN ANALYZE output (text or FORMAT JSON) and returns the slowest nodes by own time, row-estimate errors, large Seq Scans, sorts on disk, nested loops and multi-batch hashes. Use it to find why a query is slow and what to index.',
  webToolId: 'postgres-explain',
  inputSchema: input(
    {
      plan: text('The plan as printed by psql, or the JSON.'),
      limit: integer('Nodes returned, slowest first.', 1, 100, 15),
    },
    ['plan'],
  ),
  outputSchema: output(
    {
      analyzed: { type: 'boolean', description: 'The plan has actual times (EXPLAIN ANALYZE).' },
      planning_time_ms: { type: 'number', description: 'Planning time.' },
      execution_time_ms: { type: 'number', description: 'Execution time.' },
      node_count: { type: 'integer', description: 'Nodes in the plan.' },
      nodes: anyOut(
        '{ id, type, relation, index, exclusive_time_ms, percent, actual_rows, plan_rows, loops, estimate_factor, warnings }.',
      ),
      warnings: anyOut('Count per warning code (estimate, seqScan, filterRemoved, diskSort, nestedLoop, hashBatches).'),
    },
    ['analyzed', 'node_count', 'nodes', 'warnings'],
  ),
  annotations: pure,
  examples: [
    {
      summary: 'A text plan',
      input: {
        plan: "Seq Scan on users  (cost=0.00..18334.00 rows=1 width=4) (actual time=0.1..120.5 rows=1 loops=1)\n  Filter: (email = 'a'::text)\n  Rows Removed by Filter: 999999",
      },
    },
  ],
  run: ({ plan, limit }) => {
    const result = parseExplain(plan);

    if (!result.ok) {
      throw new AgentToolError(
        `Not an EXPLAIN plan (${result.error}).`,
        'Pass the complete output of EXPLAIN (ANALYZE, BUFFERS) or EXPLAIN (FORMAT JSON).',
      );
    }

    const { nodes } = result.plan;
    const warnings: Record<string, number> = {};

    for (const warning of nodes.flatMap((node) => node.warnings)) {
      warnings[warning] = (warnings[warning] ?? 0) + 1;
    }

    return {
      analyzed: result.plan.analyzed,
      ...(result.plan.planningTime === undefined ? {} : { planning_time_ms: result.plan.planningTime }),
      ...(result.plan.executionTime === undefined ? {} : { execution_time_ms: result.plan.executionTime }),
      node_count: nodes.length,
      nodes: [...nodes]
        .sort((a, b) => (b.exclusiveTime ?? b.totalCost ?? 0) - (a.exclusiveTime ?? a.totalCost ?? 0))
        .slice(0, limit)
        .map((node) => ({
          id: node.id,
          type: node.type,
          relation: node.relation,
          index: node.index,
          exclusive_time_ms: node.exclusiveTime,
          percent: node.percent,
          actual_rows: node.actualRows,
          plan_rows: node.planRows,
          loops: node.loops,
          rows_removed: node.rowsRemoved,
          estimate_factor: node.estimateFactor,
          total_cost: node.totalCost,
          warnings: node.warnings,
        })),
      warnings,
    };
  },
});

const logsTool = defineAgentTool<
  { text: string; levels?: LogLevel[]; contains: string; field: string; limit: number },
  Record<string, unknown>
>({
  ...local,
  name: 'logs_analyze',
  title: 'Parse and filter logs',
  description:
    'Parses JSON lines (slog, pino, Monolog…), laravel.log and logfmt into entries with level, time, message, fields and stack traces; filters by level, text or field (key or key=value); returns counts per level and the most frequent messages (numbers and ids folded). Use it to triage a log dump.',
  webToolId: 'log-viewer',
  inputSchema: input(
    {
      text: text('The log text.'),
      levels: {
        ...list(choice(logLevels, 'Level.'), 'Keep only these levels (all when omitted).', logLevels.length),
        uniqueItems: true,
      },
      contains: short('Keep entries whose text contains this (case-insensitive).', { default: '' }),
      field: short('Keep entries with this field (`key`) or field value (`key=value`).', { default: '' }),
      limit: integer('Entries returned (the rest is only counted).', 0, 500, 50),
    },
    ['text'],
  ),
  outputSchema: output({
    total: { type: 'integer', description: 'Parsed entries.' },
    matched: { type: 'integer', description: 'Entries after filters.' },
    levels: anyOut('Count per level among matched entries ("none" = no level).'),
    top_messages: anyOut('{ message, count, level } of matched entries.'),
    entries: anyOut('{ line, level, time, message, fields, stack } of the first matched entries.'),
  }),
  annotations: pure,
  examples: [
    {
      summary: 'Errors only',
      input: { text: '{"level":"error","msg":"db timeout"}\n{"level":"info","msg":"ok"}', levels: ['error', 'fatal'] },
    },
  ],
  run: ({ text: value, levels, contains, field, limit }) => {
    const entries = parseLogs(value);
    const matched = filterLogs(entries, {
      levels: new Set([...(levels ?? logLevels), ...(levels ? [] : ['none' as const])]),
      text: contains,
      field,
    });
    const counts: Record<string, number> = {};

    for (const entry of matched) {
      counts[entry.level ?? 'none'] = (counts[entry.level ?? 'none'] ?? 0) + 1;
    }

    return {
      total: entries.length,
      matched: matched.length,
      levels: counts,
      top_messages: topMessages(matched, 10),
      entries: matched
        .slice(0, limit)
        .map(({ line, level, time, message, fields, stack }) => ({ line, level, time, message, fields, stack })),
    };
  },
});

const laravelTool = defineAgentTool<
  { source: 'create_table' | 'json'; input: string; table?: string; model?: string },
  Record<string, unknown>
>({
  ...local,
  name: 'laravel_scaffold',
  title: 'Generate Laravel migration, model, request, resource and factory',
  description:
    'Turns a CREATE TABLE statement (MySQL, PostgreSQL or SQLite) or a sample JSON object into a Laravel migration, Eloquent model (casts, fillable, relations from *_id columns), FormRequest rules, API Resource and Factory. Returns one entry per file with its suggested path.',
  webToolId: 'laravel-kit',
  inputSchema: input(
    {
      source: choice(['create_table', 'json'] as const, 'What input contains.'),
      input: text('The CREATE TABLE statement or the JSON object.', { maxLength: 200_000 }),
      table: short('Table name for JSON input (snake_case plural).', { pattern: '^[a-z][a-z0-9_]*$', maxLength: 64 }),
      model: short('Model class name; derived from the table when omitted.', {
        pattern: '^[A-Za-z][A-Za-z0-9]*$',
        maxLength: 64,
      }),
    },
    ['source', 'input'],
  ),
  outputSchema: output({
    table: stringOut('Table name.'),
    files: anyOut('{ kind, path, code } for migration, model, request, resource and factory.'),
    skipped: anyOut('DDL lines that were not understood.'),
  }),
  annotations: { ...pure, idempotentHint: false },
  examples: [
    {
      summary: 'From DDL',
      input: {
        source: 'create_table',
        input:
          'CREATE TABLE posts (id bigserial primary key, user_id bigint not null, title varchar(200) not null, published_at timestamptz);',
      },
    },
  ],
  run: ({ source, input: value, table, model }) => {
    const parsed = source === 'create_table' ? parseCreateTable(value) : tableFromJson(value, table ?? 'items');

    if (!parsed.ok) {
      throw new AgentToolError(
        `Cannot read the ${source === 'json' ? 'JSON' : 'statement'} (${parsed.error}).`,
        source === 'json'
          ? 'Pass one JSON object (not an array).'
          : 'Pass one CREATE TABLE statement with its column list.',
      );
    }

    return {
      table: parsed.table.name,
      files: generateAll(parsed.table, model),
      skipped: 'skipped' in parsed ? parsed.skipped : [],
    };
  },
});

const timezoneTool = defineAgentTool<
  { date: string; time: string; from_zone: string; to_zones: string[] },
  Record<string, unknown>
>({
  ...local,
  name: 'timezone_convert',
  title: 'Convert a time between time zones',
  description:
    'Shows the wall-clock time of one moment in several IANA time zones, with UTC offset, hour difference, day shift and whether daylight-saving time applies. Use IANA names such as America/Sao_Paulo or Europe/Paris.',
  webToolId: 'timezone-converter',
  inputSchema: input(
    {
      date: isoDate('Date in from_zone'),
      time: short('Time in from_zone, HH:mm (24 h).', { pattern: '^\\d{1,2}:\\d{2}$', maxLength: 5 }),
      from_zone: short('IANA zone of date and time, or UTC.', { minLength: 1, maxLength: 64 }),
      to_zones: list({ type: 'string', maxLength: 64 }, 'IANA zones to show.', 30),
    },
    ['date', 'time', 'from_zone', 'to_zones'],
  ),
  outputSchema: output({
    instant: stringOut('The moment, UTC ISO 8601.'),
    views: anyOut('{ zone, date, time, offset (minutes), difference (hours), dayShift, dst }.'),
  }),
  annotations: pure,
  examples: [
    {
      summary: 'A meeting in São Paulo',
      input: {
        date: '2026-12-01',
        time: '14:00',
        from_zone: 'America/Sao_Paulo',
        to_zones: ['Europe/Lisbon', 'Asia/Tokyo'],
      },
    },
  ],
  run: ({ date, time, from_zone, to_zones }) => {
    const unknown = [from_zone, ...to_zones].filter((zone) => !isValidZone(zone));

    if (unknown.length > 0) {
      throw new AgentToolError(
        `Unknown time zone: ${unknown.join(', ')}.`,
        'Use IANA names such as America/New_York, Europe/Berlin or UTC.',
        {
          details: unknown.map((zone) => ({
            path: zone === from_zone ? '/from_zone' : '/to_zones',
            message: `unknown zone ${zone}`,
          })),
        },
      );
    }

    const instant = fromZonedTime(date, time, from_zone);

    if (!instant) {
      throw new AgentToolError('Invalid date or time.', 'Use date YYYY-MM-DD and time HH:mm.');
    }

    return { instant: instant.toISOString(), views: to_zones.map((zone) => viewIn(instant, zone, from_zone)) };
  },
});

const markdownTool = defineAgentTool<{ markdown: string }, { html: string }>({
  ...local,
  name: 'markdown_to_html',
  title: 'Render Markdown as safe HTML',
  description:
    'Converts Markdown (CommonMark plus tables, task lists, strikethrough and autolinks) to an HTML fragment that is safe to embed: raw HTML in the input is escaped as text, only http, https and mailto links are kept and images are limited to http(s) or embedded data. Use it before inserting user-written Markdown into a page.',
  webToolId: 'markdown-preview',
  inputSchema: input({ markdown: text('The Markdown source.', { maxLength: 200_000 }) }, ['markdown']),
  outputSchema: output({ html: stringOut('The HTML fragment (no <html> or <body>).') }),
  annotations: pure,
  examples: [{ summary: 'Render a README snippet', input: { markdown: '# Title\n\n- [x] done\n- [ ] todo' } }],
  run: ({ markdown }) => ({ html: markdownToHtml(markdown) }),
});

export const developerTools: readonly AgentTool[] = [
  cronTool,
  cidrTool,
  semverTool,
  dockerTool,
  curlTool,
  colorTool,
  baseTool,
  idTool,
  explainTool,
  logsTool,
  laravelTool,
  timezoneTool,
  markdownTool,
];
