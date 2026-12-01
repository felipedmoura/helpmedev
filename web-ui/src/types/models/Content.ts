import type { ContentKind } from '_enums/Content/ContentKind';
import type { ContentTopic } from '_enums/Content/ContentTopic';

export interface ContentSourceRef {
  slug: string;
  name: string;
  homepage_url: string;
}

/** A discovered item (GET /content). Text is the source's own; `url` is the original page. */
export interface ContentItem {
  id: string;
  title: string;
  summary: string | null;
  summary_origin: 'source' | null;
  url: string;
  kind: ContentKind;
  topics: { id: ContentTopic; label: string }[];
  technologies: { id: string; name: string }[];
  author: string | null;
  language: string | null;
  /** Null when the source gave no date: never shown as a time. */
  published_at: string | null;
  discovered_at: string;
  quality: number;
  source: ContentSourceRef | null;
  sources: { source: ContentSourceRef | null; url: string; metrics: Record<string, number>; first_seen_at: string }[];
}

export interface TrendStat {
  id: string;
  count: number;
  recent: number;
  trend: number;
  trending: boolean;
}

export interface ContentTopics {
  generated_at: string;
  topics: (TrendStat & { id: ContentTopic; label: string })[];
  technologies: (TrendStat & { name: string })[];
}

export interface TechnologyRef {
  id: string;
  name: string;
}

/** GET /content/technologies/{id}: a technology and what it connects to. */
export interface ContentTechnology extends TechnologyRef {
  topics: { id: ContentTopic; label: string }[];
  builds_on: TechnologyRef[];
  built_on_it: TechnologyRef[];
  related: (TechnologyRef & { shared: number })[];
  items_30d: number;
}

/** GET /content/technologies: every technology the platform knows. */
export interface TechnologySummary extends TechnologyRef {
  topics: ContentTopic[];
  builds_on: string[];
}

export interface ContentSource extends ContentSourceRef {
  connector: string;
  health: 'unknown' | 'healthy' | 'degraded' | 'failing';
  last_success_at: string | null;
  published_items: number;
}
