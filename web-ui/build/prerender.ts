import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { createServer, type Plugin } from 'vite';

import { buildAgentCatalog, buildLlmsTxt, type AgentToolEntry } from './agents';
import { applyMeta, buildRobots, buildSitemap, normalizeSiteUrl, type Alternate, type PageMeta } from './seo';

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
    processing: string;
    messages: Record<'en' | 'pt', { name: string; description: string }>;
  }[];
  categoriesInUse: readonly string[];
}

interface AgentCatalogModule {
  agentToolDescriptors: readonly AgentToolEntry[];
  agentCatalogVersion: string;
  agentGuide: string;
}

interface Locale {
  app: { name: string; tagline: string };
  seo: { homeDescription: string; toolDescription: string };
  privacy: { title: string; summary: string };
  roadmap: { title: string; intro: string };
  learn: { title: string; summary: string };
  hub: { title: string; summary: string };
  resources: {
    sections: { discover: { name: string; description: string }; workbench: { name: string; description: string } };
  };
  agents: { title: string; summary: string };
  benchmark: { title: string; summary: string };
  assistant: { title: string; summary: string };
  categories: Record<string, { name: string; description: string } | undefined>;
}

type ModuleLoader = (url: string) => Promise<Record<string, unknown>>;

/** `/agent-tools.json` and `/llms.txt` from the live catalog and registry (ADR 0022). */
function renderAgentFiles(
  registry: RegistryModule,
  en: Locale,
  agents: AgentCatalogModule,
  siteUrl: string | undefined,
): { catalog: string; llms: string } {
  return {
    catalog: buildAgentCatalog(agents.agentToolDescriptors, agents.agentCatalogVersion, siteUrl),
    llms: buildLlmsTxt({
      siteName: en.app.name,
      tagline: en.app.tagline,
      guide: agents.agentGuide,
      agentTools: agents.agentToolDescriptors,
      webTools: registry.tools.map((tool) => ({
        id: tool.id,
        category: tool.category,
        processing: tool.processing,
        name: tool.messages.en.name,
        description: tool.messages.en.description,
      })),
      siteUrl,
    }),
  };
}

async function loadAgentFiles(load: ModuleLoader, siteUrl: string | undefined) {
  const registry = (await load('/src/features/Tools/registry.ts')) as unknown as RegistryModule;
  const en = ((await load('/src/i18n/locales/en.json')) as unknown as { default: Locale }).default;
  const agents = (await load('/src/features/Agents/catalog.ts')) as unknown as AgentCatalogModule;

  return renderAgentFiles(registry, en, agents, siteUrl);
}

/** Serves the same agent files during development, so the links on the Agents page work with `vite`. */
export function agentFilesInDev(): Plugin {
  const types: Record<string, string> = {
    '/llms.txt': 'text/plain; charset=utf-8',
    '/agent-tools.json': 'application/json; charset=utf-8',
  };

  return {
    name: 'helpmedev:agent-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? '';
        const type = types[path];

        if (!type) {
          next();

          return;
        }

        loadAgentFiles((url) => server.ssrLoadModule(url), undefined)
          .then((files) => {
            response.setHeader('Content-Type', type);
            response.end(path === '/llms.txt' ? files.llms : files.catalog);
          })
          .catch(next);
      });
    },
  };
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
        const load = async (locale: 'en' | 'pt') =>
          ((await server.ssrLoadModule(`/src/i18n/locales/${locale}.json`)) as { default: Locale }).default;
        const locales = { en: await load('en'), pt: await load('pt') };
        const en = locales.en;
        const agents = (await server.ssrLoadModule('/src/features/Agents/catalog.ts')) as AgentCatalogModule;
        const template = await readFile(join(outDir, 'index.html'), 'utf8');
        const pages: PageMeta[] = [];

        // English lives at the root, Portuguese under /pt (ADR 0030). Every page lists both as alternates.
        for (const [locale, messages] of Object.entries(locales) as [keyof typeof locales, Locale][]) {
          const prefix = locale === 'en' ? '' : `/${locale}`;
          const at = (path: string) => (path === '/' ? prefix || '/' : `${prefix}${path}`);
          const alternatesOf = (path: string): Alternate[] => [
            { hreflang: 'en', path: path === '/' ? '/' : path },
            { hreflang: 'pt', path: path === '/' ? '/pt' : `/pt${path}` },
            { hreflang: 'x-default', path: path === '/' ? '/' : path },
          ];
          const page = (path: string, meta: Omit<PageMeta, 'path' | 'lang' | 'alternates'>): PageMeta => ({
            ...meta,
            path: at(path),
            lang: locale,
            alternates: alternatesOf(path),
          });

          pages.push(
            page('/', {
              title: `${messages.app.name} · ${messages.app.tagline}`,
              description: `${messages.app.tagline} ${messages.seo.homeDescription}`,
              heading: messages.app.name,
              isHome: true,
              jsonLd: {
                '@type': 'WebSite',
                name: messages.app.name,
                inLanguage: locale,
                ...(siteUrl && {
                  potentialAction: {
                    '@type': 'SearchAction',
                    target: `${siteUrl}${at('/')}?q={search_term_string}`,
                    'query-input': 'required name=search_term_string',
                  },
                }),
              },
            }),
            page('/roadmap', {
              title: messages.roadmap.title,
              description: messages.roadmap.intro,
              heading: messages.roadmap.title,
            }),
            page('/discover', {
              title: messages.resources.sections.discover.name,
              description: messages.resources.sections.discover.description,
              heading: messages.resources.sections.discover.name,
              jsonLd: {
                '@type': 'CollectionPage',
                name: messages.resources.sections.discover.name,
                description: messages.resources.sections.discover.description,
                inLanguage: locale,
              },
            }),
            page('/workbench', {
              title: messages.resources.sections.workbench.name,
              description: messages.resources.sections.workbench.description,
              heading: messages.resources.sections.workbench.name,
              jsonLd: {
                '@type': 'CollectionPage',
                name: messages.resources.sections.workbench.name,
                description: messages.resources.sections.workbench.description,
                inLanguage: locale,
              },
            }),
            page('/tools', {
              title: messages.hub.title,
              description: messages.hub.summary,
              heading: messages.hub.title,
            }),
            page('/learn', {
              title: messages.learn.title,
              description: messages.learn.summary,
              heading: messages.learn.title,
            }),
            page('/agents', {
              title: messages.agents.title,
              description: messages.agents.summary
                .replace('{{count}}', String(agents.agentToolDescriptors.length))
                .replace(
                  '{{local}}',
                  String(agents.agentToolDescriptors.filter((tool) => tool.runtime === 'local').length),
                ),
              heading: messages.agents.title,
            }),
            page('/benchmark', {
              title: messages.benchmark.title,
              description: messages.benchmark.summary,
              heading: messages.benchmark.title,
            }),
            page('/assistant', {
              title: messages.assistant.title,
              description: messages.assistant.summary,
              heading: messages.assistant.title,
            }),
            page('/privacy', {
              title: messages.privacy.title,
              description: messages.privacy.summary,
              heading: messages.privacy.title,
            }),
            ...registry.categoriesInUse.map((category) =>
              page(`/categories/${category}`, {
                title: messages.categories[category]?.name ?? category,
                description: messages.categories[category]?.description ?? messages.app.tagline,
                heading: messages.categories[category]?.name ?? category,
              }),
            ),
            ...registry.tools.map((tool) => {
              const { name, description } = tool.messages[locale];
              const summary = messages.seo.toolDescription.replace('{{description}}', description);

              return page(`/tools/${tool.id}`, {
                title: name,
                description: summary,
                heading: name,
                jsonLd: {
                  '@type': 'SoftwareApplication',
                  name,
                  description: summary,
                  inLanguage: locale,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'Any',
                  keywords: tool.tags.join(', '),
                  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                },
              });
            }),
          );
        }

        for (const page of pages) {
          const file = page.path === '/' ? join(outDir, 'index.html') : join(outDir, page.path, 'index.html');

          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, applyMeta(template, page, siteUrl, en.app.name));
        }

        await writeFile(join(outDir, 'robots.txt'), buildRobots(siteUrl));
        const agentFiles = renderAgentFiles(registry, en, agents, siteUrl);

        await writeFile(join(outDir, 'agent-tools.json'), agentFiles.catalog);
        await writeFile(join(outDir, 'llms.txt'), agentFiles.llms);

        if (siteUrl) {
          await writeFile(
            join(outDir, 'sitemap.xml'),
            buildSitemap(
              pages.map((page) => ({ path: page.path, alternates: page.alternates })),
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
