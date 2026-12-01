import { describe, expect, it } from 'vitest';

import { applyMeta, buildRobots, buildSitemap, normalizeSiteUrl } from './seo';

const template = `<!doctype html><html><head>
    <meta name="description" content="Default" />
    <title>HelpMeDev · Everything</title>
  </head><body><div id="root"></div></body></html>`;

const meta = {
  path: '/tools/json-formatter',
  title: 'JSON <Formatter>',
  description: 'Pretty-print "JSON" & more',
  heading: 'JSON Formatter',
  jsonLd: { '@type': 'SoftwareApplication', name: 'x</script><script>alert(1)' },
};

describe('applyMeta', () => {
  it('sets title, description, canonical link and structured data, escaping everything', () => {
    const html = applyMeta(template, meta, 'https://example.org');

    expect(html).toContain('<title>JSON &lt;Formatter&gt; · HelpMeDev</title>');
    expect(html).toContain('content="Pretty-print &quot;JSON&quot; &amp; more"');
    expect(html).toContain('<link rel="canonical" href="https://example.org/tools/json-formatter" />');
    expect(html).toContain('"url":"https://example.org/tools/json-formatter"');
    expect(html).not.toContain('</script><script>alert');
    expect(html).toContain('<noscript><h1>JSON Formatter</h1>');
    expect(html).toContain('<meta property="og:image" content="https://example.org/og.png" />');
    expect(html).toContain('content="summary_large_image"');
  });

  it('sets the language and links every alternate, so search engines pair the translations', () => {
    const html = applyMeta(
      `<!doctype html><html lang="en"><head><title>x</title></head><body><div id="root"></div></body></html>`,
      {
        ...meta,
        path: '/pt/tools/json-formatter',
        lang: 'pt',
        alternates: [
          { hreflang: 'en', path: '/tools/json-formatter' },
          { hreflang: 'pt', path: '/pt/tools/json-formatter' },
          { hreflang: 'x-default', path: '/tools/json-formatter' },
        ],
      },
      'https://example.org',
    );

    expect(html).toContain('<html lang="pt"');
    expect(html).toContain('<link rel="canonical" href="https://example.org/pt/tools/json-formatter" />');
    expect(html).toContain('hreflang="en" href="https://example.org/tools/json-formatter"');
    expect(html).toContain('hreflang="pt" href="https://example.org/pt/tools/json-formatter"');
    expect(html).toContain('hreflang="x-default" href="https://example.org/tools/json-formatter"');
  });

  it('omits canonical links without a site URL and keeps the home title as is', () => {
    const html = applyMeta(template, { ...meta, path: '/', title: 'HelpMeDev · Tagline' });

    expect(html).not.toContain('canonical');
    expect(html).toContain('<title>HelpMeDev · Tagline</title>');
  });
});

describe('site files', () => {
  it('accepts only http(s) origins', () => {
    expect(normalizeSiteUrl('https://a.dev/')).toBe('https://a.dev');
    expect(normalizeSiteUrl('javascript:alert(1)')).toBeUndefined();
    expect(normalizeSiteUrl('')).toBeUndefined();
  });

  it('builds the sitemap and robots.txt', () => {
    expect(buildSitemap(['/', '/tools/a'], 'https://a.dev')).toContain('<loc>https://a.dev/tools/a</loc>');
    expect(buildSitemap([{ path: '/pt', alternates: [{ hreflang: 'en', path: '/' }] }], 'https://a.dev')).toContain(
      '<loc>https://a.dev/pt</loc><xhtml:link rel="alternate" hreflang="en" href="https://a.dev/"/>',
    );
    expect(buildRobots('https://a.dev')).toContain('Sitemap: https://a.dev/sitemap.xml');
    expect(buildRobots(undefined)).not.toContain('Sitemap');
  });
});
