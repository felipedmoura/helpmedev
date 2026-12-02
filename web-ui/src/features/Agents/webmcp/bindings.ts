import { ApiError, NetworkError } from '_api/client';
import { lookupCep, lookupCnpj } from '_api/fetchers/br';
import { lookupDns, reverseDns } from '_api/fetchers/dns';
import { lookupRdap } from '_api/fetchers/domain';
import { checkTls } from '_api/fetchers/tls';
import { inspectWeb, readSiteFiles } from '_api/fetchers/web';
import { routes } from '_api/routes';
import { HttpStatus } from '_enums/HttpStatus';
import type { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { tools as webTools } from '_features/Tools/registry';
import { toolPath } from '_hooks/app/links';

import { agentToolDescriptors, localAgentTools } from '../catalog';
import { AgentErrorCode, type AgentCallResult, type AgentError, type AgentToolDescriptor } from '../contract';
import { findContentTechnology, findContentTopics, listContentSources, searchContent } from '_api/fetchers/content';
import { executeAgentTool, toJsonValue } from '../execute';
import { input, short } from '../schema';
import { contentToolDescriptors } from '../tools/content';
import { networkToolDescriptors } from '../tools/network';
import { validateInput } from '../validate';

import type { AgentToolBinding } from './register';

type ServerCall = (input: Record<string, unknown>) => Promise<unknown>;

/** Network tools call the same REST endpoints as their web pages, so limits, validation and auditing are shared. */
const serverCalls: Record<string, ServerCall> = {
  dns_lookup: (body) => lookupDns(routes.tools.dns.lookup, body as never),
  dns_reverse: (body) => reverseDns(routes.tools.dns.reverse, body as never),
  domain_rdap: (body) => lookupRdap(routes.tools.domain.rdap, body as never),
  web_inspect: (body) => inspectWeb(routes.tools.web.inspect, body as never),
  web_files: (body) => readSiteFiles(routes.tools.web.files, body as never),
  tls_check: (body) => checkTls(routes.tools.tls.check, body as never),
  cep_lookup: (body) => lookupCep(routes.tools.br.cep, body as never),
  cnpj_lookup: (body) => lookupCnpj(routes.tools.br.cnpj, body as never),
  content_search: async (body) => {
    const page = await searchContent(routes.content.search, body, Number(body.page ?? 1), new AbortController().signal);

    return {
      data: page.data,
      meta: {
        page: page.meta.current_page,
        per_page: page.meta.per_page,
        total: page.meta.total,
        last_page: page.meta.last_page,
      },
    };
  },
  content_technology: (body) =>
    findContentTechnology(routes.content.technology(String(body.id)), new AbortController().signal),
  content_topics: (): Promise<unknown> => findContentTopics(routes.content.topics, new AbortController().signal),
  content_sources: async (): Promise<unknown> => ({
    data: await listContentSources(routes.content.sources, new AbortController().signal),
  }),
};

/** Maps an API failure to the agent error envelope, with a recovery hint. */
export function apiFailure(error: unknown): AgentError {
  if (error instanceof ApiError) {
    if (error.status === HttpStatus.UnprocessableEntity) {
      return {
        code: AgentErrorCode.InvalidInput,
        message: error.body?.message ?? 'The input was rejected.',
        hint: 'Fix the fields listed in details and call again.',
        details: Object.entries(error.body?.errors ?? {}).map(([field, messages]) => ({
          path: `/${field.replace(/\./g, '/')}`,
          message: messages.join(' '),
        })),
      };
    }
    if (error.status === HttpStatus.TooManyRequests) {
      return {
        code: AgentErrorCode.RateLimited,
        message: 'Too many requests from this address.',
        hint: 'Wait about a minute before calling a network tool again.',
      };
    }
  }

  return {
    code: AgentErrorCode.Unavailable,
    message:
      error instanceof NetworkError ? 'The HelpMeDev server cannot be reached.' : 'The network service is unavailable.',
    hint: 'Retry later; local tools keep working offline.',
  };
}

function serverBinding(descriptor: AgentToolDescriptor): AgentToolBinding {
  const call = serverCalls[descriptor.name];

  return {
    descriptor,
    execute: async (raw): Promise<AgentCallResult> => {
      const validation = validateInput(descriptor.inputSchema, raw);

      if (!validation.ok) {
        return {
          ok: false,
          tool: descriptor.name,
          error: {
            code: AgentErrorCode.InvalidInput,
            message: 'The input does not match the tool input schema.',
            hint: 'Fix the fields listed in details and call again.',
            details: validation.errors,
          },
        };
      }
      if (!call) {
        return {
          ok: false,
          tool: descriptor.name,
          error: {
            code: AgentErrorCode.UnknownTool,
            message: 'Not available in this page.',
            hint: 'Use the HelpMeDev MCP endpoint.',
          },
        };
      }

      try {
        return {
          ok: true,
          tool: descriptor.name,
          data: toJsonValue((await call(validation.value)) as Record<string, unknown>),
        };
      } catch (error) {
        return { ok: false, tool: descriptor.name, error: apiFailure(error) };
      }
    },
  };
}

const agentToolsByWebTool = new Map<string, string[]>();

for (const tool of agentToolDescriptors) {
  if (tool.webToolId) {
    agentToolsByWebTool.set(tool.webToolId, [...(agentToolsByWebTool.get(tool.webToolId) ?? []), tool.name]);
  }
}

/** Page-level tools: they let an agent find any of the 150+ web tools and show one to the person. */
function pageBindings(navigate: (path: string) => void): AgentToolBinding[] {
  const listDescriptor = {
    name: 'list_web_tools',
    title: 'List HelpMeDev web tools',
    description:
      'Lists the web tools of this site (id, English name and description, category, whether input stays in the browser, page path and the agent tools that do the same). Filter with query (matches id, name, description and tags) or category. Use open_web_tool to show one to the person.',
    inputSchema: input({
      query: short('Words to search for.', { default: '', maxLength: 100 }),
      category: short('Category id, e.g. formatters, generators, validators.', { maxLength: 40 }),
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  } as const;
  const openDescriptor = {
    name: 'open_web_tool',
    title: 'Open a HelpMeDev web tool',
    description:
      'Navigates this tab to a web tool page so the person can use it. Use list_web_tools first to find the id. Changes only what this tab shows.',
    inputSchema: input(
      { id: short('Web tool id, e.g. json-formatter.', { minLength: 1, maxLength: 64, pattern: '^[a-z0-9-]+$' }) },
      ['id'],
    ),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  } as const;

  return [
    {
      descriptor: listDescriptor,
      execute: async (raw) => {
        const validation = validateInput(listDescriptor.inputSchema, raw);

        if (!validation.ok) {
          return {
            ok: false,
            tool: listDescriptor.name,
            error: {
              code: AgentErrorCode.InvalidInput,
              message: 'Invalid input.',
              hint: 'Fix the fields listed in details.',
              details: validation.errors,
            },
          };
        }

        const query = validation.value.query;
        const words = (typeof query === 'string' ? query : '').toLowerCase().split(/\s+/).filter(Boolean);
        const category = validation.value.category as ToolCategory | undefined;
        const found = webTools
          .filter((tool) => !category || tool.category === category)
          .filter((tool) => {
            const haystack = [tool.id, tool.messages.en.name, tool.messages.en.description, ...tool.tags]
              .join(' ')
              .toLowerCase();

            return words.every((word) => haystack.includes(word));
          })
          .map((tool) => ({
            id: tool.id,
            name: tool.messages.en.name,
            description: tool.messages.en.description,
            category: tool.category,
            runs_in_browser: tool.processing === ToolProcessing.Client,
            path: toolPath(tool.id),
            agent_tools: agentToolsByWebTool.get(tool.id) ?? [],
          }));

        return Promise.resolve({ ok: true, tool: listDescriptor.name, data: { count: found.length, tools: found } });
      },
    },
    {
      descriptor: openDescriptor,
      execute: async (raw) => {
        const id = typeof (raw as { id?: unknown }).id === 'string' ? (raw as { id: string }).id : '';
        const tool = webTools.find((candidate) => candidate.id === id);

        if (!tool) {
          return {
            ok: false,
            tool: openDescriptor.name,
            error: {
              code: AgentErrorCode.InvalidInput,
              message: `No web tool with id "${id}".`,
              hint: 'Call list_web_tools to find the id.',
              details: [{ path: '/id', message: 'unknown id' }],
            },
          };
        }

        navigate(toolPath(tool.id));

        return Promise.resolve({
          ok: true,
          tool: openDescriptor.name,
          data: { opened: tool.id, path: toolPath(tool.id), name: tool.messages.en.name },
        });
      },
    },
  ];
}

/** Everything this page offers to in-browser agents for the given permissions. */
export function buildBindings({
  serverTools,
  navigate,
}: {
  serverTools: boolean;
  navigate: (path: string) => void;
}): AgentToolBinding[] {
  return [
    ...localAgentTools.map((tool) => ({
      descriptor: tool,
      execute: (raw: Record<string, unknown>) => executeAgentTool(localAgentTools, tool.name, raw),
    })),
    ...(serverTools ? [...networkToolDescriptors, ...contentToolDescriptors].map(serverBinding) : []),
    ...pageBindings(navigate),
  ];
}

export const pageToolNames = ['list_web_tools', 'open_web_tool'] as const;
