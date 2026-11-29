export type ExplainWarning = 'estimate' | 'seqScan' | 'filterRemoved' | 'diskSort' | 'nestedLoop' | 'hashBatches';

export interface PlanNode {
  id: number;
  /** "Hash Left Join", "Index Scan", "HashAggregate"… */
  type: string;
  relation?: string;
  alias?: string;
  index?: string;
  /** "SubPlan 1", "InitPlan 1", "CTE x" when the node is not a regular child. */
  label?: string;
  startupCost?: number;
  totalCost?: number;
  planRows?: number;
  actualTime?: number;
  actualRows?: number;
  loops?: number;
  neverExecuted?: boolean;
  rowsRemoved?: number;
  /** Other lines worth reading (conditions, keys, sort/hash details, buffers), as [label, value]. */
  details: [string, string][];
  children: PlanNode[];
  /** Time spent in this node alone (ms), across all loops. */
  exclusiveTime?: number;
  /** Share of the total execution time spent in this node alone (0–100). */
  percent?: number;
  /** actual / estimated rows (per loop); > 1 means underestimated. */
  estimateFactor?: number;
  warnings: ExplainWarning[];
  /** Detail values parsed for the warnings. */
  sortDisk?: boolean;
  hashBatches?: number;
}

export interface ExplainPlan {
  root: PlanNode;
  format: 'json' | 'text';
  analyzed: boolean;
  planningTime?: number;
  executionTime?: number;
  /** All nodes in tree order. */
  nodes: PlanNode[];
}

export type ExplainResult = { ok: true; plan: ExplainPlan } | { ok: false; error: 'empty' | 'unrecognized' | 'json' };

const SEQ_SCAN_ROWS = 10_000;
const ESTIMATE_FACTOR = 10;

/* ------------------------------------------------------------------ JSON */

type JsonPlan = Record<string, unknown> & { Plans?: JsonPlan[] };

const num = (value: unknown): number | undefined => (typeof value === 'number' ? value : undefined);
const scalar = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : JSON.stringify(value);
const str = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

function displayType(plan: JsonPlan): string {
  const type = str(plan['Node Type']) ?? '?';
  const join = str(plan['Join Type']);
  const strategy = str(plan.Strategy);

  if (type === 'Aggregate' && strategy && strategy !== 'Plain') {
    return { Hashed: 'HashAggregate', Sorted: 'GroupAggregate', Mixed: 'MixedAggregate' }[strategy] ?? type;
  }
  if (join && join !== 'Inner') {
    const kind = `${join} Join`;

    return type === 'Nested Loop' ? `Nested Loop ${kind}` : type.replace(/ Join$/, ` ${kind}`);
  }

  return type;
}

const DETAIL_KEYS = [
  'Index Cond',
  'Recheck Cond',
  'Hash Cond',
  'Merge Cond',
  'Join Filter',
  'Filter',
  'Sort Key',
  'Group Key',
  'Sort Method',
  'Cache Key',
  'Workers Planned',
  'Workers Launched',
  'Heap Fetches',
];

function fromJson(plan: JsonPlan, ids: { next: number }): PlanNode {
  const details: [string, string][] = [];

  for (const key of DETAIL_KEYS) {
    const value = plan[key];

    if (value !== undefined) {
      details.push([key, Array.isArray(value) ? value.map(scalar).join(', ') : scalar(value)]);
    }
  }
  if (plan['Sort Space Used'] !== undefined) {
    details.push(['Sort Space', `${scalar(plan['Sort Space Used'])}kB (${str(plan['Sort Space Type']) ?? '?'})`]);
  }
  if (plan['Hash Batches'] !== undefined) {
    details.push(['Hash', `Buckets: ${scalar(plan['Hash Buckets'])}  Batches: ${scalar(plan['Hash Batches'])}`]);
  }

  const hit = num(plan['Shared Hit Blocks']);
  const read = num(plan['Shared Read Blocks']);

  if (hit || read) {
    details.push(['Buffers', `shared hit=${hit ?? 0} read=${read ?? 0}`]);
  }

  const relationship = str(plan['Parent Relationship']);
  const removed = (num(plan['Rows Removed by Filter']) ?? 0) + (num(plan['Rows Removed by Join Filter']) ?? 0);
  const loops = num(plan['Actual Loops']);

  return {
    id: ids.next++,
    type: displayType(plan),
    relation: str(plan['Relation Name']) && [str(plan.Schema), str(plan['Relation Name'])].filter(Boolean).join('.'),
    alias: str(plan.Alias) !== str(plan['Relation Name']) ? str(plan.Alias) : undefined,
    index: str(plan['Index Name']),
    label: relationship === 'SubPlan' || relationship === 'InitPlan' ? str(plan['Subplan Name']) : undefined,
    startupCost: num(plan['Startup Cost']),
    totalCost: num(plan['Total Cost']),
    planRows: num(plan['Plan Rows']),
    actualTime: num(plan['Actual Total Time']),
    actualRows: num(plan['Actual Rows']),
    loops,
    neverExecuted: loops === 0,
    rowsRemoved: removed || undefined,
    details,
    children: (plan.Plans ?? []).map((child) => fromJson(child, ids)),
    warnings: [],
    sortDisk: str(plan['Sort Space Type']) === 'Disk' || /external/i.test(str(plan['Sort Method']) ?? ''),
    hashBatches: num(plan['Hash Batches']),
  };
}

/* ------------------------------------------------------------------ text */

const NODE =
  /^(?<head>.+?)(?:\s+\(cost=(?<sc>[\d.]+)\.\.(?<tc>[\d.]+) rows=(?<pr>\d+) width=\d+\))?(?:\s+\((?:actual (?:time=[\d.]+\.\.(?<at>[\d.]+) )?rows=(?<ar>[\d.]+) loops=(?<lo>\d+)|(?<never>never executed))\))?\s*$/;

function headParts(head: string): Pick<PlanNode, 'type' | 'relation' | 'alias' | 'index'> {
  const match = /^(?<type>.+?)(?: using (?<index>\S+))?(?: on (?<relation>\S+)(?: (?<alias>\S+))?)?$/.exec(head.trim());
  const groups = match?.groups ?? {};
  const type = groups.type ?? head.trim();

  if (/^Bitmap Index Scan$/.test(type) && groups.relation) {
    return { type, index: groups.relation };
  }

  return { type, relation: groups.relation, alias: groups.alias, index: groups.index };
}

/** Strips psql decoration: the "QUERY PLAN" header, the dashes, "(n rows)", quotes and " +" continuations. */
function unwrap(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s*\+$/, '').replace(/^"(.*)"$/, '$1'))
    .filter(
      (line) =>
        line.trim() &&
        !/^\s*QUERY PLAN\s*$/.test(line) &&
        !/^-+$/.test(line.trim()) &&
        !/^\(\d+ rows?\)$/.test(line.trim()),
    );
}

function fromText(lines: string[]): { root: PlanNode; planningTime?: number; executionTime?: number } | undefined {
  const stack: { indent: number; node: PlanNode }[] = [];
  const ids = { next: 0 };
  let root: PlanNode | undefined;
  let label: string | undefined;
  let planningTime: number | undefined;
  let executionTime: number | undefined;

  for (const line of lines) {
    const column = line.search(/\S/);
    const content = line.trim();
    const timing = /^(Planning|Execution) Time: ([\d.]+) ms$/.exec(content);

    if (timing) {
      if (timing[1] === 'Planning') {
        planningTime = Number(timing[2]);
      } else {
        executionTime = Number(timing[2]);
      }
      continue;
    }

    const arrow = content.startsWith('->');

    if (arrow || !root) {
      const indent = arrow ? column : -1;
      const match = NODE.exec(arrow ? content.slice(2).trim() : content);
      const groups = match?.groups;

      if (!groups?.head) {
        return undefined;
      }

      const node: PlanNode = {
        id: ids.next++,
        ...headParts(groups.head),
        label,
        startupCost: groups.sc ? Number(groups.sc) : undefined,
        totalCost: groups.tc ? Number(groups.tc) : undefined,
        planRows: groups.pr ? Number(groups.pr) : undefined,
        actualTime: groups.at ? Number(groups.at) : undefined,
        actualRows: groups.ar ? Number(groups.ar) : undefined,
        loops: groups.lo ? Number(groups.lo) : undefined,
        neverExecuted: Boolean(groups.never),
        details: [],
        children: [],
        warnings: [],
      };

      label = undefined;
      while (stack.length && (stack.at(-1)?.indent ?? -1) >= indent) {
        stack.pop();
      }
      stack.at(-1)?.node.children.push(node);
      root ??= node;
      stack.push({ indent, node });
      continue;
    }

    while (stack.length > 1 && (stack.at(-1)?.indent ?? -1) >= column) {
      stack.pop();
    }
    if (/^(SubPlan|InitPlan|CTE) /.test(content)) {
      label = content;
      continue;
    }

    const node = stack.at(-1)?.node;
    const detail = /^([^:]+): (.*)$/.exec(content);

    if (!node) {
      continue;
    }
    if (detail?.[1] && detail[2] !== undefined) {
      const [, key, value] = detail;

      node.details.push([key, value]);
      if (/^Rows Removed by (Join )?Filter$/.test(key)) {
        node.rowsRemoved = (node.rowsRemoved ?? 0) + Number(value);
      }
      if (key === 'Sort Method' && /external|Disk:/i.test(value)) {
        node.sortDisk = true;
      }
      if (key === 'Buckets') {
        node.hashBatches = Number(/Batches: (\d+)/.exec(value)?.[1] ?? 1);
      }
    } else {
      node.details.push(['', content]);
    }
  }

  return root && { root, planningTime, executionTime };
}

/* ------------------------------------------------------------------ analysis */

function walk(node: PlanNode, visit: (node: PlanNode, parent?: PlanNode) => void, parent?: PlanNode): void {
  visit(node, parent);
  node.children.forEach((child) => {
    walk(child, visit, node);
  });
}

const totalOf = (node: PlanNode): number | undefined =>
  node.actualTime === undefined ? undefined : node.actualTime * Math.max(node.loops ?? 1, 1);

function analyze(root: PlanNode, executionTime: number | undefined): PlanNode[] {
  const nodes: PlanNode[] = [];
  const total = executionTime ?? totalOf(root) ?? 0;
  const limited = new Set<PlanNode>();

  walk(root, (node, parent) => {
    if (parent && (parent.type === 'Limit' || limited.has(parent))) {
      limited.add(node);
    }
  });

  walk(root, (node, parent) => {
    nodes.push(node);

    const own = totalOf(node);

    if (own !== undefined) {
      // Children's time is included in the parent's; InitPlans/SubPlans included too, so subtract them all.
      const children = node.children.reduce((sum, child) => sum + (totalOf(child) ?? 0), 0);

      node.exclusiveTime = Math.max(own - children, 0);
      node.percent = total > 0 ? Math.min((node.exclusiveTime / total) * 100, 100) : undefined;
    }
    if (node.actualRows !== undefined && node.planRows !== undefined && !node.neverExecuted) {
      node.estimateFactor = Math.max(node.actualRows, 1) / Math.max(node.planRows, 1);
      // Under a Limit the node stops early, so fewer rows than estimated is expected.
      if (
        node.estimateFactor >= ESTIMATE_FACTOR ||
        (node.estimateFactor <= 1 / ESTIMATE_FACTOR && !limited.has(node))
      ) {
        node.warnings.push('estimate');
      }
    }

    const produced = (node.actualRows ?? node.planRows ?? 0) * Math.max(node.loops ?? 1, 1);
    const removed = node.rowsRemoved ?? 0;

    if (node.type === 'Seq Scan' && produced + removed >= SEQ_SCAN_ROWS) {
      node.warnings.push('seqScan');
    }
    if (removed >= 1000 && removed > produced * 10) {
      node.warnings.push('filterRemoved');
    }
    if (node.sortDisk) {
      node.warnings.push('diskSort');
    }
    if ((node.hashBatches ?? 1) > 1) {
      node.warnings.push('hashBatches');
    }
    if (parent && /^Nested Loop/.test(parent.type) && parent.children[1] === node && (node.loops ?? 0) >= 1000) {
      parent.warnings.push('nestedLoop');
    }
  });

  return nodes;
}

export function parseExplain(input: string): ExplainResult {
  const text = input.trim();

  if (!text) {
    return { ok: false, error: 'empty' };
  }

  const lines = unwrap(text);
  const joined = lines.join('\n').trim();

  if (/^[[{]/.test(joined)) {
    let parsed: unknown;

    try {
      parsed = JSON.parse(joined);
    } catch {
      return { ok: false, error: 'json' };
    }

    const top = (Array.isArray(parsed) ? parsed[0] : parsed) as Record<string, unknown> | undefined;
    const plan = top?.Plan as JsonPlan | undefined;

    if (!plan || typeof plan !== 'object') {
      return { ok: false, error: 'unrecognized' };
    }

    const root = fromJson(plan, { next: 0 });
    const executionTime = num(top?.['Execution Time']);

    return {
      ok: true,
      plan: {
        root,
        format: 'json',
        analyzed: root.actualTime !== undefined || root.actualRows !== undefined,
        planningTime: num(top?.['Planning Time']),
        executionTime,
        nodes: analyze(root, executionTime),
      },
    };
  }

  const parsed = fromText(lines);

  if (
    !parsed ||
    (parsed.root.totalCost === undefined && parsed.root.actualRows === undefined && parsed.root.children.length === 0)
  ) {
    return { ok: false, error: 'unrecognized' };
  }

  return {
    ok: true,
    plan: {
      root: parsed.root,
      format: 'text',
      analyzed: parsed.root.actualRows !== undefined,
      planningTime: parsed.planningTime,
      executionTime: parsed.executionTime,
      nodes: analyze(parsed.root, parsed.executionTime),
    },
  };
}
