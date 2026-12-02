import type { SiteFile } from '_models/Web';

import {
  blocksEverything,
  findSiteIssues,
  parsePageMetadata,
  parseRobots,
  parseSecurityTxt,
  parseSitemap,
} from './siteFiles';

const file = (name: string, body: string | null, extra: Partial<SiteFile> = {}): SiteFile => ({
  name,
  path: `/${name}`,
  final_url: null,
  status: body === null ? 404 : 200,
  content_type: 'text/plain',
  bytes: body?.length ?? 0,
  truncated: false,
  body,
  error: null,
  duration_ms: 10,
  ...extra,
});

describe('parseRobots', () => {
  const text = `# comment
User-agent: Googlebot
User-agent: Bingbot
Disallow: /private/
Allow: /private/public
Crawl-delay: 5

User-agent: *
Disallow: /

Sitemap: https://example.com/sitemap.xml
Sitemap: https://example.com/news.xml
Noindex: /old
nonsense`;

  it('groups consecutive user agents and reads rules', () => {
    const robots = parseRobots(text);

    expect(robots.groups).toEqual([
      { agents: ['Googlebot', 'Bingbot'], allow: ['/private/public'], disallow: ['/private/'], crawlDelay: 5 },
      { agents: ['*'], allow: [], disallow: ['/'], crawlDelay: null },
    ]);
    expect(robots.sitemaps).toEqual(['https://example.com/sitemap.xml', 'https://example.com/news.xml']);
    expect(robots.unknownLines).toBe(2);
    expect(blocksEverything(robots)).toBe(true);
  });

  it('treats an empty Disallow as allowing everything', () => {
    const robots = parseRobots('User-agent: *\nDisallow:\n');

    expect(robots.groups[0]?.disallow).toEqual([]);
    expect(blocksEverything(robots)).toBe(false);
  });

  it('ignores rules before any user agent and survives garbage', () => {
    expect(parseRobots('Disallow: /x\n\u0000\u0001: : :').groups).toEqual([]);
    expect(parseRobots('').groups).toEqual([]);
  });

  it('caps what it keeps', () => {
    const many = `User-agent: *\n${Array.from({ length: 1000 }, (_, i) => `Disallow: /p${String(i)}`).join('\n')}`;

    expect(parseRobots(many).groups[0]?.disallow).toHaveLength(200);
  });
});

describe('parseSitemap', () => {
  it('reads urlsets and indexes', () => {
    const urlset =
      '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/a</loc></url><url><loc> https://example.com/b </loc></url></urlset>';
    const index =
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://example.com/s1.xml</loc></sitemap></sitemapindex>';

    expect(parseSitemap(urlset)).toEqual({
      kind: 'urlset',
      locations: ['https://example.com/a', 'https://example.com/b'],
      total: 2,
    });
    expect(parseSitemap(index)).toEqual({ kind: 'index', locations: ['https://example.com/s1.xml'], total: 1 });
  });

  it('rejects other XML and broken documents', () => {
    expect(parseSitemap('<rss></rss>')).toBeNull();
    expect(parseSitemap('<urlset><url>')).toBeNull();
    expect(parseSitemap('not xml')).toBeNull();
  });

  it('counts beyond the cap but keeps only the cap', () => {
    const urls = Array.from({ length: 500 }, (_, i) => `<url><loc>https://e.com/${String(i)}</loc></url>`).join('');
    const result = parseSitemap(`<urlset>${urls}</urlset>`);

    expect(result?.total).toBe(500);
    expect(result?.locations).toHaveLength(200);
  });
});

describe('parseSecurityTxt', () => {
  it('reads fields, contacts and expiry', () => {
    const result = parseSecurityTxt(
      '# note\nContact: mailto:sec@example.com\nContact: https://example.com/report\nExpires: 2027-01-01T00:00:00Z\nPreferred-Languages: en, pt\n',
    );

    expect(result.contacts).toEqual(['mailto:sec@example.com', 'https://example.com/report']);
    expect(result.expires?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(result.signed).toBe(false);
    expect(result.fields).toHaveLength(4);
  });

  it('detects a signed file and ignores the armor lines', () => {
    const signed =
      '-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA512\n\nContact: mailto:a@b.co\nExpires: nonsense\n-----BEGIN PGP SIGNATURE-----\nabc\n-----END PGP SIGNATURE-----';
    const result = parseSecurityTxt(signed);

    expect(result.signed).toBe(true);
    expect(result.expires).toBeNull();
    expect(result.contacts).toEqual(['mailto:a@b.co']);
  });
});

describe('parsePageMetadata', () => {
  const html = `<!doctype html><html lang="pt-BR"><head>
    <meta charset="utf-8"><title> Example </title>
    <meta name="description" content="A page"><meta name="viewport" content="width=device-width">
    <meta name="robots" content="noindex, follow"><meta name="theme-color" content="#fff">
    <link rel="canonical" href="https://example.com/"><link rel="icon" href="/favicon.ico">
    <link rel="alternate" hreflang="en" href="https://example.com/en"><link rel="alternate" hreflang="pt" href="https://example.com/pt">
    <meta property="og:title" content="OG"><meta name="twitter:card" content="summary">
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":["WebSite","Thing"]}]}</script>
    <script type="application/ld+json">{broken</script>
    <script>window.__pwned = true</script></head><body><h1>Hi</h1><h1>Again</h1><img src="x" onerror="window.__pwned=true"></body></html>`;

  it('extracts head metadata without running anything', () => {
    const page = parsePageMetadata(html, false);

    expect(page).toMatchObject({
      title: 'Example',
      description: 'A page',
      canonical: 'https://example.com/',
      language: 'pt-BR',
      robots: 'noindex, follow',
      viewport: 'width=device-width',
      charset: 'utf-8',
      themeColor: '#fff',
      icons: ['/favicon.ico'],
      openGraph: { 'og:title': 'OG' },
      twitter: { 'twitter:card': 'summary' },
      h1Count: 2,
      headCut: false,
    });
    expect(page.alternates).toEqual([
      { hreflang: 'en', href: 'https://example.com/en' },
      { hreflang: 'pt', href: 'https://example.com/pt' },
    ]);
    expect(page.structuredData.sort()).toEqual(['Organization', 'Thing', 'WebSite']);
    expect((window as unknown as Record<string, unknown>).__pwned).toBeUndefined();
  });

  it('handles an empty or hostile document', () => {
    expect(parsePageMetadata('', true)).toMatchObject({ title: null, description: null, headCut: true, h1Count: 0 });
    expect(parsePageMetadata('<<<>>>\u0000<title>x', false).title).toBe('x');
  });
});

describe('findSiteIssues', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const goodHome = file(
    'home',
    '<html lang="en"><head><title>T</title><meta name="description" content="d"><meta name="viewport" content="x"><link rel="canonical" href="/"><meta property="og:title" content="t"></head><body><h1>x</h1></body></html>',
    { content_type: 'text/html' },
  );
  const ids = (files: SiteFile[]) => findSiteIssues(files, now).map((finding) => finding.id);

  it('is quiet when everything is in place', () => {
    expect(
      ids([
        goodHome,
        file('robots', 'User-agent: *\nDisallow: /admin\nSitemap: https://example.com/sitemap.xml'),
        file('sitemap', '<urlset></urlset>'),
        file('security', 'Contact: mailto:a@b.co\nExpires: 2027-06-01T00:00:00Z'),
      ]),
    ).toEqual([]);
  });

  it('flags what is missing or risky', () => {
    expect(
      ids([
        file('home', '<html><head></head><body></body></html>'),
        file('robots', 'User-agent: *\nDisallow: /'),
        file('sitemap', null),
        file('security', null),
      ]),
    ).toEqual(
      expect.arrayContaining([
        'noTitle',
        'noDescription',
        'noCanonical',
        'noLanguage',
        'noViewport',
        'noOpenGraph',
        'noH1',
        'robotsBlocksAll',
        'sitemapMissing',
        'securityMissing',
      ]),
    );
  });

  it('flags an expired security.txt and a missing contact', () => {
    expect(
      ids([goodHome, file('robots', 'Sitemap: https://x.co/s.xml'), file('security', 'Expires: 2025-01-01T00:00:00Z')]),
    ).toEqual(expect.arrayContaining(['securityExpired', 'securityNoContact']));
  });

  it('does not judge pages that were not found', () => {
    expect(ids([file('home', null), file('robots', null), file('sitemap', null), file('security', null)])).toEqual([
      'robotsMissing',
      'sitemapMissing',
      'securityMissing',
    ]);
  });
});
