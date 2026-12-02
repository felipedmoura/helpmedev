const _ = <P extends string[]>(...parts: P) => parts;

/** API route tuples. They double as TanStack Query keys. */
export const routes = {
  meta: {
    show: _('v1'),
    health: _('v1', 'health'),
  },
  content: {
    search: _('v1', 'content'),
    topics: _('v1', 'content', 'topics'),
    sources: _('v1', 'content', 'sources'),
    technologies: _('v1', 'content', 'technologies'),
    technology: (id: string) => _('v1', 'content', 'technologies', id),
  },
  resources: {
    search: _('v1', 'resources'),
    facets: _('v1', 'resources', 'facets'),
  },
  roadmap: {
    board: _('v1', 'roadmap'),
  },
  tools: {
    br: {
      cep: _('v1', 'tools', 'br', 'cep'),
      cnpj: _('v1', 'tools', 'br', 'cnpj'),
    },
    dns: {
      lookup: _('v1', 'tools', 'dns', 'lookup'),
      reverse: _('v1', 'tools', 'dns', 'reverse'),
    },
    web: {
      inspect: _('v1', 'tools', 'web', 'inspect'),
      files: _('v1', 'tools', 'web', 'files'),
    },
    tls: {
      check: _('v1', 'tools', 'tls', 'check'),
    },
    domain: {
      rdap: _('v1', 'tools', 'domain', 'rdap'),
    },
  },
} as const;
