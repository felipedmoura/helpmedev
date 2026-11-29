import { parseExplain, type PlanNode } from './explain';
import { EXPLAIN_SAMPLE } from './explain.samples';

const find = (nodes: PlanNode[], type: string) => nodes.find((node) => node.type === type) as PlanNode;

describe('parseExplain (text)', () => {
  const result = parseExplain(EXPLAIN_SAMPLE);
  if (!result.ok) throw new Error(result.error);
  const { plan } = result;

  it('builds the tree from the psql output', () => {
    expect(plan).toMatchObject({ format: 'text', analyzed: true, planningTime: 0.412, executionTime: 815.903 });
    expect(plan.nodes.map((node) => node.type)).toEqual([
      'Limit',
      'Sort',
      'HashAggregate',
      'Hash Join',
      'Seq Scan',
      'Hash',
      'Index Only Scan',
    ]);
    expect(plan.root.children[0]?.children[0]?.children[0]?.children.map((node) => node.type)).toEqual([
      'Seq Scan',
      'Hash',
    ]);
    expect(find(plan.nodes, 'Seq Scan')).toMatchObject({
      relation: 'orders',
      alias: 'o',
      planRows: 1000,
      actualRows: 981204,
      rowsRemoved: 1018796,
    });
    expect(find(plan.nodes, 'Index Only Scan')).toMatchObject({
      index: 'customers_pkey',
      relation: 'customers',
      alias: 'c',
    });
    expect(find(plan.nodes, 'Hash Join').details).toContainEqual(['Hash Cond', '(o.customer_id = c.id)']);
  });

  it('computes exclusive time and flags the problems', () => {
    const scan = find(plan.nodes, 'Seq Scan');
    const join = find(plan.nodes, 'Hash Join');

    expect(scan.exclusiveTime).toBeCloseTo(301.528);
    expect(join.exclusiveTime).toBeCloseTo(512.774 - 301.528 - 12.202);
    expect(scan.percent).toBeCloseTo((301.528 / 815.903) * 100);
    expect(scan.warnings).toEqual(['estimate', 'seqScan']);
    // Fewer rows than estimated under a Limit is expected, not a bad estimate.
    expect(find(plan.nodes, 'Sort').warnings).toEqual(['diskSort']);
    expect(join.warnings).toContain('estimate');
    expect(find(plan.nodes, 'Hash').warnings).toEqual([]);
  });

  it('reads plans without ANALYZE and tolerates pgAdmin quotes', () => {
    const quoted = parseExplain('"Seq Scan on users  (cost=0.00..18.50 rows=850 width=36)"\n"  Filter: (id > 10)"');
    expect(quoted).toMatchObject({
      ok: true,
      plan: { analyzed: false, root: { type: 'Seq Scan', relation: 'users', totalCost: 18.5 } },
    });
  });
});

describe('parseExplain (JSON)', () => {
  const json = JSON.stringify([
    {
      Plan: {
        'Node Type': 'Nested Loop',
        'Join Type': 'Left',
        'Total Cost': 100,
        'Plan Rows': 10,
        'Actual Total Time': 50,
        'Actual Rows': 10,
        'Actual Loops': 1,
        Plans: [
          {
            'Node Type': 'Seq Scan',
            'Relation Name': 'a',
            Alias: 'a',
            'Plan Rows': 5000,
            'Actual Total Time': 5,
            'Actual Rows': 5000,
            'Actual Loops': 1,
          },
          {
            'Node Type': 'Index Scan',
            'Relation Name': 'b',
            Alias: 'bb',
            'Index Name': 'b_pkey',
            'Index Cond': '(id = a.b_id)',
            'Plan Rows': 1,
            'Actual Total Time': 0.008,
            'Actual Rows': 1,
            'Actual Loops': 5000,
          },
        ],
      },
      'Planning Time': 0.1,
      'Execution Time': 51,
    },
  ]);

  it('maps the fields, names joins like the text format and flags many inner loops', () => {
    const result = parseExplain(`QUERY PLAN\n----------\n${json}`);
    if (!result.ok) throw new Error(result.error);

    expect(result.plan.root).toMatchObject({ type: 'Nested Loop Left Join', warnings: ['nestedLoop'] });
    expect(result.plan.root.children[1]).toMatchObject({
      index: 'b_pkey',
      alias: 'bb',
      details: [['Index Cond', '(id = a.b_id)']],
    });
    expect(result.plan.root.exclusiveTime).toBeCloseTo(50 - 5 - 40);
    expect(result.plan.executionTime).toBe(51);
  });

  it('reports what is wrong with the input', () => {
    expect(parseExplain('')).toEqual({ ok: false, error: 'empty' });
    expect(parseExplain('[{')).toEqual({ ok: false, error: 'json' });
    expect(parseExplain('{"a":1}')).toEqual({ ok: false, error: 'unrecognized' });
    expect(parseExplain('hello world')).toEqual({ ok: false, error: 'unrecognized' });
  });
});
