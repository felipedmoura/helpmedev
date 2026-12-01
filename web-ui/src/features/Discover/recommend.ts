import type { ContentTopic } from '_enums/Content/ContentTopic';
import type { ContentItem } from '_models/Content';
import { activeInterests, interestWeight, toolCategoryTopics, type Interest } from '_state/interest-model';
import type { ToolManifest } from '_features/Tools/types';

/** Newer matters more, but a good item does not vanish overnight: its weight halves every three days. */
const RECENCY_HALF_LIFE_DAYS = 3;
/** However much a person likes a topic, one source does not get to fill the feed. */
export const MAX_PER_SOURCE = 3;

export interface Recommendation {
  item: ContentItem;
  score: number;
  /** The interests that raised it, strongest first: shown as "because...". */
  reasons: ContentTopic[];
}

/**
 * Orders items for one person, locally: quality x recency x (1 + how much its topics interest them). Items about a
 * topic they muted are left out. Items that match nothing are kept and simply rank by quality and recency, so a new
 * visitor gets a sensible feed, not an empty one. At most {@link MAX_PER_SOURCE} per source come first; the rest follow.
 */
export function rankForYou(
  items: readonly ContentItem[],
  interests: readonly Interest[],
  now: number,
  limit = 30,
): Recommendation[] {
  const byTopic = new Map(interests.map((interest) => [interest.topic, interest]));

  const scored = items
    .filter((item) => !item.topics.some((topic) => byTopic.get(topic.id)?.muted))
    .map((item): Recommendation => {
      const matches = item.topics
        .map((topic) => ({ topic: topic.id, weight: interestWeight(byTopic.get(topic.id)) }))
        .filter((match) => match.weight > 0)
        .sort((a, b) => b.weight - a.weight);
      const boost = Math.min(
        1.5,
        matches.reduce((sum, match) => sum + match.weight, 0),
      );
      const ageDays = Math.max(0, now - new Date(item.published_at ?? item.discovered_at).getTime()) / 86_400_000;

      return {
        item,
        score: item.quality * 0.5 ** (ageDays / RECENCY_HALF_LIFE_DAYS) * (1 + boost),
        reasons: matches.slice(0, 2).map((match) => match.topic),
      };
    })
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));

  const perSource = new Map<string, number>();
  const first: Recommendation[] = [];
  const rest: Recommendation[] = [];

  for (const entry of scored) {
    const source = entry.item.source?.slug ?? '';
    const count = perSource.get(source) ?? 0;

    if (count < MAX_PER_SOURCE) {
      perSource.set(source, count + 1);
      first.push(entry);
    } else {
      rest.push(entry);
    }
  }

  return [...first, ...rest].slice(0, limit);
}

/**
 * Tools to suggest on the home page: those whose category matches a topic the person is interested in, best match
 * first, never the ones they already see in their own shortcuts. Empty until there is a real signal.
 */
export function recommendTools(
  tools: readonly ToolManifest[],
  interests: readonly Interest[],
  exclude: ReadonlySet<string>,
  limit = 6,
): ToolManifest[] {
  const active = new Map(activeInterests(interests).map((interest) => [interest.topic, interest]));

  return tools
    .filter((tool) => !exclude.has(tool.id))
    .map((tool) => ({
      tool,
      score: toolCategoryTopics[tool.category].reduce((sum, topic) => sum + interestWeight(active.get(topic)), 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.id.localeCompare(b.tool.id))
    .slice(0, limit)
    .map((entry) => entry.tool);
}
