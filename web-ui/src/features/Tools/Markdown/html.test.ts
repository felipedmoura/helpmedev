import { markdownToHtml } from './html';

describe('markdownToHtml', () => {
  it('renders the common blocks and inlines', () => {
    expect(markdownToHtml('# Title\n\nA **bold** and `code` with [a link](https://example.com).')).toBe(
      '<h1>Title</h1>\n<p>A <strong>bold</strong> and <code>code</code> with <a href="https://example.com" rel="noopener noreferrer nofollow">a link</a>.</p>',
    );
  });

  it('renders lists, tasks, tables and code', () => {
    const html = markdownToHtml('- [x] done\n- todo\n\n| a | b |\n|:-:|--|\n| 1 | 2 |\n\n```js\nx < 1\n```');

    expect(html).toContain('<li><input type="checkbox" disabled checked> done</li>');
    expect(html).toContain('<th style="text-align:center">a</th>');
    expect(html).toContain('<pre><code class="language-js">x &lt; 1</code></pre>');
  });

  it('escapes raw HTML and drops unsafe links, attributes and images', () => {
    const html = markdownToHtml(
      '<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1)) ![a"b](javascript:alert(1)) ![ok](https://x.test/a.png "t")\n\n```"><script>\nx\n```',
    );

    expect(html).not.toMatch(/<script|<img src=x|javascript:|onerror=alert\(1\)>/);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<img src="https://x.test/a.png" alt="ok">');
    expect(html).toContain('a&quot;b');
    expect(html).not.toContain('class="language-"><script>');
  });
});
