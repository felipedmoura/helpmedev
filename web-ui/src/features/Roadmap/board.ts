import type { RoadmapStatus } from '_enums/RoadmapStatus';
import { roadmapStatuses } from '_enums/RoadmapStatus';
import type { RoadmapItem } from '_models/Roadmap';

export function groupByStatus(items: readonly RoadmapItem[]): Record<RoadmapStatus, RoadmapItem[]> {
  const groups = Object.fromEntries(roadmapStatuses.map((status) => [status, [] as RoadmapItem[]])) as Record<
    RoadmapStatus,
    RoadmapItem[]
  >;

  for (const item of items) {
    groups[item.status].push(item);
  }

  return groups;
}

/** Tags used by at least one item, most used first (ties alphabetical). */
export function tagsOf(items: readonly RoadmapItem[]): string[] {
  const counts = new Map<string, number>();

  for (const item of items) {
    for (const tag of item.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts.entries()].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([tag]) => tag);
}

export function filterByTag(items: readonly RoadmapItem[], tag: string | undefined): RoadmapItem[] {
  return tag ? items.filter((item) => item.tags.includes(tag)) : [...items];
}

export interface Progress {
  total: number;
  counts: Record<RoadmapStatus, number>;
}

export function progressOf(items: readonly RoadmapItem[]): Progress {
  const groups = groupByStatus(items);

  return {
    total: items.length,
    counts: Object.fromEntries(roadmapStatuses.map((status) => [status, groups[status].length])) as Record<
      RoadmapStatus,
      number
    >,
  };
}

/** Pre-filled "new issue" link for the repository, or undefined when no valid https repository URL is configured. */
export function suggestionUrl(repository: string | undefined, title: string, body: string): string | undefined {
  try {
    const url = new URL(repository ?? '');

    if (url.protocol !== 'https:') {
      return undefined;
    }

    url.pathname = `${url.pathname.replace(/\/+$/, '')}/issues/new`;
    url.search = new URLSearchParams({ labels: 'idea', title, body }).toString();

    return url.toString();
  } catch {
    return undefined;
  }
}

/** A shipped date such as "Nov 29, 2026" in the user's language. `iso` is a calendar date (no time zone). */
export function formatShipped(iso: string, locale: string): string {
  const date = new Date(`${iso}T00:00:00Z`);

  return Number.isNaN(date.getTime())
    ? iso
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}
