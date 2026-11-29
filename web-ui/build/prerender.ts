import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { createServer, type Plugin } from 'vite';

import { applyMeta, buildRobots, buildSitemap, normalizeSiteUrl, type PageMeta } from './seo';

interface PrerenderOptions {
  alias: Record<string, string>;
  /** Public origin (e.g. `https://helpmedev.example`); canonical links and the sitemap need it. */
  siteUrl?: string;
}

interface RegistryModule {
  tools: readonly {
    id: string;
    category: string;
    tags: readonly string[];
    messages: { en: { name: string; description: string } };
  }[];
  categoriesInUse: readonly string[];
}

interface Locale {
  app: { name: string; tagline: string };
  privacy: { title: string; summary: string };
  roadmap: { title: string; intro: string };
  categories: Record<string, { name: string; description: string } | undefined>;
}

/**
 * After the SPA is built, writes one specialized copy of `index.html` per route (home, categories, tools) with
 * its own title, description, canonical link and structured data, plus `robots.txt` and `sitemap.xml`.
 * The SPA still takes over in the browser. nginx serves these files through `try_files $uri/index.html`.
 */
export function prerender({ alias, siteUrl: rawSiteUrl }: PrerenderOptions): Plugin {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  let outDir = 'dist';
  let root = process.cwd();

  return {
    name: 'helpmedev:prerender',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
      root = config.root;
    },
    async closeBundle() {
      const server = await createServer({
        configFile: false,
        root,
        logLevel: 'error',
        appType: 'custom',
        server: { middlewareMode: true, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
        resolve: { alias },
      });

      try {
        const registry = (await server.ssrLoadModule('/src/features/Tools/registry.ts')) as RegistryModule;
        const en = ((await server.ssrLoadModule('/src/i18n/locales/en.json')) as { default: Locale }).default;
        const template = await readFile(join(outDir, 'index.html'), 'utf8');
        const pages: PageMeta[] = [
          {
            path: '/',
            title: `${en.app.name} · ${en.app.tagline}`,
            description: `${en.app.tagline} Free, open-source developer tools that run in your browser. No sign-up.`,
            heading: en.app.name,
            jsonLd: {
              '@type': 'WebSite',
              name: en.app.name,
              ...(siteUrl && {
                potentialAction: {
                  '@type': 'SearchAction',
                  target: `${siteUrl}/?q={search_term_string}`,
                  'query-input': 'required name=search_term_string',
                },
              }),
            },
          },
          {
            path: '/roadmap',
            title: en.roadmap.title,
            description: en.roadmap.intro,
            heading: en.roadmap.title,
          },
          {
            path: '/privacy',
            title: en.privacy.title,
            description: en.privacy.summary,
            heading: en.privacy.title,
          },
          ...registry.categoriesInUse.map((category) => ({
            path: `/categories/${category}`,
            title: en.categories[category]?.name ?? category,
            description: en.categories[category]?.description ?? en.app.tagline,
            heading: en.categories[category]?.name ?? category,
          })),
          ...registry.tools.map((tool) => ({
            path: `/tools/${tool.id}`,
            title: tool.messages.en.name,
            description: tool.messages.en.description,
            heading: tool.messages.en.name,
            jsonLd: {
              '@type': 'SoftwareApplication',
              name: tool.messages.en.name,
              description: tool.messages.en.description,
              applicationCategory: 'DeveloperApplication',
              operatingSystem: 'Any',
              keywords: tool.tags.join(', '),
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
          })),
        ];

        for (const page of pages) {
          const file = page.path === '/' ? join(outDir, 'index.html') : join(outDir, page.path, 'index.html');

          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, applyMeta(template, page, siteUrl, en.app.name));
        }

        await writeFile(join(outDir, 'robots.txt'), buildRobots(siteUrl));

        if (siteUrl) {
          await writeFile(
            join(outDir, 'sitemap.xml'),
            buildSitemap(
              pages.map((page) => page.path),
              siteUrl,
            ),
          );
        }
      } finally {
        await server.close();
      }
    },
  };
}
