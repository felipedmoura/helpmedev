import type { SiteFile } from '_models/Web';

/** Parsing of third-party text. Everything here treats its input as data: markup is read with an inert DOMParser. */

export const MAX_ITEMS = 200;

// ---- robots.txt (RFC 9309) ----

export interface RobotsGroup {
  agents: string[];
  allow: string[];
  disallow: string[];
  crawlDelay: number | null;
}

export interface Robots {
  groups: RobotsGroup[];
  sitemaps: string[];
  /** Lines that are neither blank, comments nor known directives. */
  unknownLines: number;
}

export function parseRobots(text: string): Robots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let collectingAgents = false;
  let unknownLines = 0;

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*$/, '').trim();

    if (line === '') {
      continue;
    }

    const separator = line.indexOf(':');

    if (separator < 1) {
      unknownLines += 1;

      continue;
    }

    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (field === 'sitemap') {
      if (sitemaps.length < MAX_ITEMS) {
        sitemaps.push(value);
      }

      continue;
    }

    if (field === 'user-agent') {
      // Consecutive user-agent lines share one group; a rule line closes the agent list.
      if (!current || !collectingAgents) {
        current = { agents: [], allow: [], disallow: [], crawlDelay: null };
        groups.push(current);
      }

      current.agents.push(value);
      collectingAgents = true;

      continue;
    }

    collectingAgents = false;

    if (!current) {
      unknownLines += 1;

      continue;
    }

    if (field === 'disallow') {
      if (value !== '' && current.disallow.length < MAX_ITEMS) {
        current.disallow.push(value);
      }
    } else if (field === 'allow') {
      if (value !== '' && current.allow.length < MAX_ITEMS) {
        current.allow.push(value);
      }
    } else if (field === 'crawl-delay') {
      const delay = Number(value);

      current.crawlDelay = Number.isFinite(delay) && delay >= 0 ? delay : current.crawlDelay;
    } else {
      unknownLines += 1;
    }
  }

  return { groups, sitemaps, unknownLines };
}

/** True when the wildcard group disallows the whole site: "Disallow: /". */
export function blocksEverything(robots: Robots): boolean {
  return robots.groups.some(
    (group) => group.agents.includes('*') && group.disallow.includes('/') && !group.allow.includes('/'),
  );
}

// ---- sitemap.xml ----

export interface Sitemap {
  kind: 'urlset' | 'index';
  /** `<loc>` values, capped at MAX_ITEMS. */
  locations: string[];
  /** Total `<loc>` elements, even beyond the cap. */
  total: number;
}

export function parseSitemap(text: string): Sitemap | null {
  const doc = new DOMParser().parseFromString(text, 'application/xml');

  if (doc.getElementsByTagName('parsererror').length > 0) {
    return null;
  }

  const rootName = doc.documentElement.localName;

  if (rootName !== 'urlset' && rootName !== 'sitemapindex') {
    return null;
  }

  const all = Array.from(doc.getElementsByTagNameNS('*', 'loc'), (node) => node.textContent.trim()).filter(
    (value) => value !== '',
  );

  return { kind: rootName === 'urlset' ? 'urlset' : 'index', locations: all.slice(0, MAX_ITEMS), total: all.length };
}

// ---- security.txt (RFC 9116) ----

export interface SecurityTxt {
  fields: { name: string; value: string }[];
  /** Expires, when present and valid. */
  expires: Date | null;
  contacts: string[];
  signed: boolean;
}

export function parseSecurityTxt(text: string): SecurityTxt {
  const signed = /-----BEGIN PGP SIGNED MESSAGE-----/.test(text);
  const fields: SecurityTxt['fields'] = [];

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim();

    if (line === '' || line.startsWith('#') || line.startsWith('-----') || /^Hash:/i.test(line)) {
      continue;
    }

    const separator = line.indexOf(':');

    if (separator > 0 && fields.length < MAX_ITEMS) {
      fields.push({ name: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() });
    }
  }

  const expires = fields.find((field) => field.name.toLowerCase() === 'expires')?.value;
  const parsed = expires ? new Date(expires) : null;

  return {
    fields,
    expires: parsed && !Number.isNaN(parsed.getTime()) ? parsed : null,
    contacts: fields.filter((field) => field.name.toLowerCase() === 'contact').map((field) => field.value),
    signed,
  };
}

// ---- Home page metadata ----

export interface PageMetadata {
  title: string | null;
  description: string | null;
  canonical: string | null;
  language: string | null;
  robots: string | null;
  viewport: string | null;
  charset: string | null;
  themeColor: string | null;
  icons: string[];
  openGraph: Record<string, string>;
  twitter: Record<string, string>;
  alternates: { hreflang: string; href: string }[];
  /** Types of JSON-LD structures found (e.g. Organization, WebSite). */
  structuredData: string[];
  h1Count: number;
  /** The document was larger than what was read, so some tags may be missing. */
  headCut: boolean;
}

const OG_KEYS = 40;

/** Extracts the head metadata. DOMParser builds an inert document: scripts do not run and nothing is fetched. */
export function parsePageMetadata(html: string, truncated: boolean): PageMetadata {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (selector: string) => doc.querySelector(selector)?.getAttribute('content')?.trim() || null;
  const openGraph: Record<string, string> = {};
  const twitter: Record<string, string> = {};

  for (const node of Array.from(doc.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')).slice(
    0,
    OG_KEYS * 2,
  )) {
    const key = node.getAttribute('property') ?? node.getAttribute('name') ?? '';
    const content = node.getAttribute('content')?.trim() ?? '';

    if (content !== '') {
      (key.startsWith('og:') ? openGraph : twitter)[key] = content;
    }
  }

  const structuredData = new Set<string>();

  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).slice(0, 20)) {
    try {
      collectTypes(JSON.parse(script.textContent) as unknown, structuredData, 0);
    } catch {
      // Invalid JSON-LD is common; it is simply not listed.
    }
  }

  return {
    title: doc.title.trim() || null,
    description: meta('meta[name="description" i]'),
    canonical: doc.querySelector('link[rel~="canonical" i]')?.getAttribute('href')?.trim() || null,
    language: doc.documentElement.getAttribute('lang')?.trim() || null,
    robots: meta('meta[name="robots" i]'),
    viewport: meta('meta[name="viewport" i]'),
    charset: doc.querySelector('meta[charset]')?.getAttribute('charset')?.trim() || null,
    themeColor: meta('meta[name="theme-color" i]'),
    icons: Array.from(
      doc.querySelectorAll('link[rel~="icon" i], link[rel="apple-touch-icon" i]'),
      (node) => node.getAttribute('href')?.trim() ?? '',
    )
      .filter((value) => value !== '')
      .slice(0, 10),
    openGraph,
    twitter,
    alternates: Array.from(doc.querySelectorAll('link[rel="alternate" i][hreflang]'), (node) => ({
      hreflang: node.getAttribute('hreflang') ?? '',
      href: node.getAttribute('href') ?? '',
    }))
      .filter((entry) => entry.hreflang !== '' && entry.href !== '')
      .slice(0, MAX_ITEMS),
    structuredData: [...structuredData].slice(0, 20),
    h1Count: doc.querySelectorAll('h1').length,
    headCut: truncated,
  };
}

function collectTypes(value: unknown, into: Set<string>, depth: number): void {
  if (depth > 4 || typeof value !== 'object' || value === null) {
    return;
  }

  if (Array.isArray(value)) {
    value.slice(0, 50).forEach((item) => {
      collectTypes(item, into, depth + 1);
    });

    return;
  }

  const record = value as Record<string, unknown>;
  const type = record['@type'];

  for (const entry of Array.isArray(type) ? type : [type]) {
    if (typeof entry === 'string' && entry.length <= 60) {
      into.add(entry);
    }
  }

  collectTypes(record['@graph'], into, depth + 1);
}

// ---- Findings ----

export type SiteFindingId =
  | 'noTitle'
  | 'titleLong'
  | 'noDescription'
  | 'descriptionLong'
  | 'noCanonical'
  | 'noLanguage'
  | 'noViewport'
  | 'noIndex'
  | 'noOpenGraph'
  | 'manyH1'
  | 'noH1'
  | 'robotsMissing'
  | 'robotsBlocksAll'
  | 'sitemapMissing'
  | 'sitemapNotListed'
  | 'securityMissing'
  | 'securityExpired'
  | 'securityNoContact';

export interface SiteFinding {
  id: SiteFindingId;
  tone: 'danger' | 'warn' | 'info';
}

export function fileByName(files: readonly SiteFile[], name: string): SiteFile | undefined {
  return files.find((file) => file.name === name);
}

/** Whether a file was found: a 2xx response with a body. */
export function isPresent(file: SiteFile | undefined): file is SiteFile & { body: string } {
  return file !== undefined && file.body !== null && file.status !== null && file.status >= 200 && file.status < 300;
}

export function findSiteIssues(files: readonly SiteFile[], now: Date): SiteFinding[] {
  const findings: SiteFinding[] = [];
  const home = fileByName(files, 'home');
  const robotsFile = fileByName(files, 'robots');
  const sitemapFile = fileByName(files, 'sitemap');
  const securityFile = fileByName(files, 'security');
  const add = (id: SiteFindingId, tone: SiteFinding['tone']) => findings.push({ id, tone });

  if (isPresent(home)) {
    const page = parsePageMetadata(home.body, home.truncated);

    if (!page.title) {
      add('noTitle', 'warn');
    } else if (page.title.length > 70) {
      add('titleLong', 'info');
    }

    if (!page.description) {
      add('noDescription', 'warn');
    } else if (page.description.length > 170) {
      add('descriptionLong', 'info');
    }

    if (!page.canonical) {
      add('noCanonical', 'info');
    }

    if (!page.language) {
      add('noLanguage', 'info');
    }

    if (!page.viewport) {
      add('noViewport', 'info');
    }

    if (page.robots && /noindex/i.test(page.robots)) {
      add('noIndex', 'warn');
    }

    if (Object.keys(page.openGraph).length === 0) {
      add('noOpenGraph', 'info');
    }

    if (!page.headCut && page.h1Count === 0) {
      add('noH1', 'info');
    } else if (page.h1Count > 1) {
      add('manyH1', 'info');
    }
  }

  const robots = isPresent(robotsFile) ? parseRobots(robotsFile.body) : null;

  if (!robots) {
    add('robotsMissing', 'info');
  } else if (blocksEverything(robots)) {
    add('robotsBlocksAll', 'warn');
  }

  if (!isPresent(sitemapFile) && (robots?.sitemaps.length ?? 0) === 0) {
    add('sitemapMissing', 'info');
  } else if (robots && robots.sitemaps.length === 0) {
    add('sitemapNotListed', 'info');
  }

  if (!isPresent(securityFile)) {
    add('securityMissing', 'info');
  } else {
    const security = parseSecurityTxt(securityFile.body);

    if (security.expires && security.expires < now) {
      add('securityExpired', 'warn');
    }

    if (security.contacts.length === 0) {
      add('securityNoContact', 'warn');
    }
  }

  return findings;
}
