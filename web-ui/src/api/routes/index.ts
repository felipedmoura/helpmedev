const _ = <P extends string[]>(...parts: P) => parts;

/** API route tuples. They double as TanStack Query keys. */
export const routes = {
  meta: {
    show: _('v1'),
    health: _('v1', 'health'),
  },
  tools: {
    dns: {
      lookup: _('v1', 'tools', 'dns', 'lookup'),
    },
  },
} as const;
