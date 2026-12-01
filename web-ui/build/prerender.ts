import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { createServer, type Plugin } from 'vite';

import { buildAgentCatalog, buildLlmsTxt, type AgentToolEntry } from './agents';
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
    processing: string;
    messages: { en: { name: string; description: string } };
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
  privacy: { title: string; summary: string };
  roadmap: { title: string; intro: string };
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
        const en = ((await server.ssrLoadModule('/src/i18n/locales/en.json')) as { default: Locale }).default;
        const agents = (await server.ssrLoadModule('/src/features/Agents/catalog.ts')) as AgentCatalogModule;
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
            path: '/agents',
            title: en.agents.title,
            description: en.agents.summary
              .replace('{{count}}', String(agents.agentToolDescriptors.length))
              .replace(
                '{{local}}',
                String(agents.agentToolDescriptors.filter((tool) => tool.runtime === 'local').length),
              ),
            heading: en.agents.title,
          },
          {
            path: '/benchmark',
            title: en.benchmark.title,
            description: en.benchmark.summary,
            heading: en.benchmark.title,
          },
          {
            path: '/assistant',
            title: en.assistant.title,
            description: en.assistant.summary,
            heading: en.assistant.title,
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
        const agentFiles = renderAgentFiles(registry, en, agents, siteUrl);

        await writeFile(join(outDir, 'agent-tools.json'), agentFiles.catalog);
        await writeFile(join(outDir, 'llms.txt'), agentFiles.llms);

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
