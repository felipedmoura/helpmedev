/** Pure helpers for the build-time SEO pass (see ADR 0014). No Vite or React imports, so they are unit-tested directly. */

export interface PageMeta {
  /** Absolute path, e.g. `/tools/uuid-generator`. */
  path: string;
  title: string;
  description: string;
  heading: string;
  /** schema.org node; its `url` is filled in when a site URL is configured. */
  jsonLd?: Record<string, unknown>;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON for a `<script type="application/ld+json">` block: `<` is escaped so the data can never close the tag. */
const jsonForScript = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

export function normalizeSiteUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/\/+$/, '');

  return trimmed && /^https?:\/\//.test(trimmed) ? trimmed : undefined;
}

/** Specializes the built `index.html` for one route: head tags, structured data and a no-JS fallback. */
export function applyMeta(template: string, meta: PageMeta, siteUrl?: string, siteName = 'HelpMeDev'): string {
  const title = meta.path === '/' ? meta.title : `${meta.title} · ${siteName}`;
  const url = siteUrl ? `${siteUrl}${meta.path === '/' ? '/' : meta.path}` : undefined;
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:card" content="${siteUrl ? 'summary_large_image' : 'summary'}" />`,
  ];

  if (url) {
    // Social previews need an absolute image URL, so the image is only added when the site URL is known.
    const image = `${siteUrl}/og.png`;

    tags.push(
      `<link rel="canonical" href="${escapeHtml(url)}" />`,
      `<meta property="og:url" content="${escapeHtml(url)}" />`,
      `<meta property="og:image" content="${escapeHtml(image)}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
    );
  }

  if (meta.jsonLd) {
    const node = url ? { ...meta.jsonLd, url } : meta.jsonLd;
    tags.push(
      `<script type="application/ld+json">${jsonForScript({ '@context': 'https://schema.org', ...node })}</script>`,
    );
  }

  return template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(
      /(<meta\s+name="description"\s+content=")[^"]*(")/,
      (_all, open: string, close: string) => `${open}${escapeHtml(meta.description)}${close}`,
    )
    .replace('</head>', () => `    ${tags.join('\n    ')}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      () =>
        `<div id="root"></div>\n    <noscript><h1>${escapeHtml(meta.heading)}</h1><p>${escapeHtml(meta.description)}</p></noscript>`,
    );
}

export function buildSitemap(paths: readonly string[], siteUrl: string): string {
  const urls = paths.map((path) => `  <url><loc>${escapeHtml(siteUrl + (path === '/' ? '/' : path))}</loc></url>`);

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function buildRobots(siteUrl: string | undefined): string {
  return (
    ['User-agent: *', 'Allow: /', 'Disallow: /api/', ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`] : [])].join(
      '\n',
    ) + '\n'
  );
}
