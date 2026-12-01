import { parseInline, parseMarkdown, safeImage, safeLink, type Block, type Inline } from './markdown';

const text = (value: string): Inline => ({ type: 'text', value });

describe('safeLink', () => {
  it('allows http, https and mailto only', () => {
    expect(safeLink('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeLink('mailto:a@b.co')).toBe('mailto:a@b.co');
    expect(safeLink('javascript:alert(1)')).toBeNull();
    expect(safeLink('JaVa\tScRiPt:alert(1)')).toBeNull();
    expect(safeLink(' \u0001javascript:alert(1)')).toBeNull();
    expect(safeLink('data:text/html;base64,AAAA')).toBeNull();
    expect(safeLink('vbscript:x')).toBeNull();
    expect(safeLink('/relative')).toBeNull();
    expect(safeLink('#anchor')).toBeNull();
  });

  it('only shows small embedded images', () => {
    expect(safeImage('data:image/png;base64,iVBORw0KGgo=')).not.toBeNull();
    expect(safeImage('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(safeImage('https://tracker.example/pixel.gif')).toBeNull();
  });
});

describe('parseInline', () => {
  it('handles emphasis, strong, strikethrough and code', () => {
    expect(parseInline('a *b* **c** ~~d~~ `e`')).toEqual([
      text('a '),
      { type: 'em', children: [text('b')] },
      text(' '),
      { type: 'strong', children: [text('c')] },
      text(' '),
      { type: 'del', children: [text('d')] },
      text(' '),
      { type: 'code', value: 'e' },
    ]);
  });

  it('does not treat snake_case or math-like stars as emphasis', () => {
    expect(parseInline('snake_case_name and 2 * 3 * 4')).toEqual([text('snake_case_name and 2 * 3 * 4')]);
  });

  it('keeps raw HTML as text', () => {
    expect(parseInline('<img src=x onerror=alert(1)> <script>x</script>')).toEqual([
      text('<img src=x onerror=alert(1)> <script>x</script>'),
    ]);
  });

  it('turns safe links into links and unsafe ones into plain words', () => {
    expect(parseInline('[site](https://example.com "t")')).toEqual([
      { type: 'link', href: 'https://example.com', children: [text('site')] },
    ]);
    expect(parseInline('[click](javascript:alert(1))')).toEqual([text('click')]);
    expect(parseInline('[x](  data:text/html,hi )')).toEqual([text('x')]);
  });

  it('resolves reference links and autolinks bare URLs without the trailing dot', () => {
    expect(parseMarkdown('[docs][d]\n\n[d]: https://example.com/docs')).toEqual([
      { type: 'paragraph', children: [{ type: 'link', href: 'https://example.com/docs', children: [text('docs')] }] },
    ]);
    expect(parseInline('see https://example.com/x.')).toEqual([
      text('see '),
      { type: 'link', href: 'https://example.com/x', children: [text('https://example.com/x')] },
      text('.'),
    ]);
  });

  it('supports escapes, hard breaks and images', () => {
    expect(parseInline('\\*not\\*')).toEqual([text('*not*')]);
    expect(parseInline('a  \nb')).toEqual([text('a'), { type: 'br' }, text('b')]);
    expect(parseInline('![logo](https://x.test/a.png)')).toEqual([
      { type: 'image', alt: 'logo', src: 'https://x.test/a.png' },
    ]);
  });
});

describe('parseMarkdown', () => {
  it('parses headings, rules and paragraphs', () => {
    const blocks = parseMarkdown('# Title\n\nSome text\nmore\n\n---\n\nSetext\n======');

    expect(blocks.map((block) => block.type)).toEqual(['heading', 'paragraph', 'rule', 'heading']);
    expect(blocks[3]).toMatchObject({ level: 1 });
  });

  it('parses fenced code verbatim, including an unclosed fence', () => {
    expect(parseMarkdown('```ts\nconst a = "<b>";\n```')).toEqual([
      { type: 'code', language: 'ts', value: 'const a = "<b>";' },
    ]);
    expect(parseMarkdown('```\nopen')).toEqual([{ type: 'code', language: '', value: 'open' }]);
  });

  it('parses nested lists and task items', () => {
    const [list] = parseMarkdown('- one\n  - nested\n- [x] done\n- [ ] todo');

    expect(list).toMatchObject({ type: 'list', ordered: false });
    const items = (list as Extract<Block, { type: 'list' }>).items;

    expect(items).toHaveLength(3);
    expect(items[0]?.blocks.map((block) => block.type)).toEqual(['paragraph', 'list']);
    expect(items.map((item) => item.checked)).toEqual([null, true, false]);
  });

  it('keeps the start of an ordered list', () => {
    expect(parseMarkdown('3. a\n4. b')[0]).toMatchObject({ type: 'list', ordered: true, start: 3 });
  });

  it('parses block quotes with nested content', () => {
    expect(parseMarkdown('> # Quote\n> text')[0]).toMatchObject({
      type: 'quote',
      blocks: [{ type: 'heading' }, { type: 'paragraph' }],
    });
  });

  it('parses tables with alignment', () => {
    const [table] = parseMarkdown('| a | b |\n|:--|--:|\n| 1 | 2 |\n| 3 |');

    expect(table).toMatchObject({ type: 'table', align: ['left', 'right'] });
    expect((table as Extract<Block, { type: 'table' }>).rows).toHaveLength(2);
  });

  it('never throws on hostile or odd input', () => {
    const odd = [
      '[',
      '[](',
      '![[',
      '`'.repeat(50),
      '*'.repeat(200),
      '> '.repeat(100),
      '- '.repeat(100),
      '|||\n|-|',
      '\u0000',
    ];

    for (const input of odd) {
      expect(() => parseMarkdown(input)).not.toThrow();
    }
  });

  it('survives deep nesting and unmatched markers without freezing', () => {
    const started = performance.now();

    expect(() => parseMarkdown('> '.repeat(5000))).not.toThrow();
    expect(() => parseMarkdown('- '.repeat(3000) + 'x')).not.toThrow();
    expect(() => parseMarkdown('*a '.repeat(20_000))).not.toThrow();
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
