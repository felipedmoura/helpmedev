import type { ToolCategory } from '_enums/Tool/ToolCategory';

export const homePath = '/';

export function toolPath(id: string): string {
  return `/tools/${id}`;
}

export function categoryPath(category: ToolCategory): string {
  return `/categories/${category}`;
}

export function searchPath(query: string): string {
  return query ? `/?${new URLSearchParams({ q: query }).toString()}` : '/';
}

export const toolsPath = '/tools';

/** The tools hub, scrolled to one group of categories. */
export function toolGroupPath(group: string): string {
  return `${toolsPath}#${group}`;
}
