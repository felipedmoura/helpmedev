import { contentTopics, parseContentTopic, ContentTopic } from '_enums/Content/ContentTopic';
import { ToolCategory } from '_enums/Tool/ToolCategory';

/**
 * Explainable interest model, computed entirely in the browser (ADR 0033). Nothing here is sent anywhere: the server
 * ranks nothing per person, and a profile cannot be reconstructed from requests.
 *
 * What is recorded: that a tool page or a discovered item was opened, a topic was explored, a resource starred or a
 * recommendation followed, with the topics involved. Never what was typed, searched or pasted.
 */

export const activityStorageKey = 'helpmedev.activity.v1';
export const preferencesStorageKey = 'helpmedev.personalization.v1';

export const MAX_EVENTS = 500;
export const RETENTION_MS = 90 * 86_400_000;
/** Interest halves every two weeks without new evidence. */
export const HALF_LIFE_MS = 14 * 86_400_000;
/** The score at which an interest counts as fully established. */
export const SATURATION = 6;
/** What following a topic is worth: about three opened items. */
export const FOLLOW_FLOOR = 3;

export type ActivityType =
  'tool_opened' | 'item_opened' | 'topic_explored' | 'favorite_added' | 'recommendation_clicked';

export const activityWeights: Record<ActivityType, number> = {
  tool_opened: 1,
  topic_explored: 1.5,
  item_opened: 2,
  recommendation_clicked: 2.5,
  favorite_added: 3,
};

const activityTypes = Object.keys(activityWeights) as ActivityType[];

export interface ActivityEvent {
  type: ActivityType;
  /** Milliseconds since the epoch. */
  at: number;
  topics: ContentTopic[];
}

export interface Preferences {
  /** Off: nothing is recorded and nothing is reranked. */
  enabled: boolean;
  /** Choices a person made; they beat anything inferred. */
  explicit: Partial<Record<ContentTopic, 'follow' | 'mute'>>;
}

export const defaultPreferences: Preferences = { enabled: true, explicit: {} };

export interface Interest {
  topic: ContentTopic;
  /** Weighted, decayed evidence. 0 when there is none. */
  score: number;
  /** How much evidence stands behind the score, 0-1. */
  confidence: number;
  evidence: number;
  lastInteraction: number | null;
  origin: 'explicit' | 'inferred';
  muted: boolean;
}

// ---------------------------------------------------------------- stored data is untrusted

function parseJson(raw: string | null): unknown {
  try {
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function parseActivity(raw: string | null, now: number): ActivityEvent[] {
  const value = parseJson(raw);

  if (!Array.isArray(value)) {
    return [];
  }

  const events: ActivityEvent[] = [];

  for (const entry of value as unknown[]) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }

    const { type, at, topics } = entry as Record<string, unknown>;

    if (
      typeof type !== 'string' ||
      !activityTypes.includes(type as ActivityType) ||
      typeof at !== 'number' ||
      !Number.isFinite(at) ||
      at > now + 60_000 ||
      now - at > RETENTION_MS ||
      !Array.isArray(topics)
    ) {
      continue;
    }

    const known = [...new Set((topics as unknown[]).flatMap((topic) => parseContentTopic(String(topic)) ?? []))];

    if (known.length > 0) {
      events.push({ type: type as ActivityType, at, topics: known.slice(0, 5) });
    }
  }

  return events.slice(-MAX_EVENTS);
}

export function parsePreferences(raw: string | null): Preferences {
  const value = parseJson(raw);

  if (typeof value !== 'object' || value === null) {
    return defaultPreferences;
  }

  const { enabled, explicit } = value as Record<string, unknown>;
  const choices: Preferences['explicit'] = {};

  if (typeof explicit === 'object' && explicit !== null) {
    for (const [key, choice] of Object.entries(explicit as Record<string, unknown>)) {
      const topic = parseContentTopic(key);

      if (topic && (choice === 'follow' || choice === 'mute')) {
        choices[topic] = choice;
      }
    }
  }

  return { enabled: enabled !== false, explicit: choices };
}

// ---------------------------------------------------------------- recording

/** Appends an event; old and surplus events are dropped. Pure: the caller stores the result. */
export function appendEvent(events: readonly ActivityEvent[], event: ActivityEvent, now: number): ActivityEvent[] {
  const topics = [...new Set(event.topics)].slice(0, 5);

  if (topics.length === 0) {
    return [...events];
  }

  return [...events, { ...event, topics }].filter((entry) => now - entry.at <= RETENTION_MS).slice(-MAX_EVENTS);
}

// ---------------------------------------------------------------- the model

/**
 * Every topic with its interest, strongest first. Recent behavior counts more than old: each event's weight halves
 * every {@link HALF_LIFE_MS}. A topic a person follows never scores below {@link FOLLOW_FLOOR} and does not fade; a
 * muted topic scores 0.
 */
export function computeInterests(events: readonly ActivityEvent[], preferences: Preferences, now: number): Interest[] {
  const interests = contentTopics.map((topic): Interest => {
    const own = events.filter((event) => event.topics.includes(topic));
    const decayed = own.reduce(
      (sum, event) => sum + activityWeights[event.type] * 0.5 ** ((now - event.at) / HALF_LIFE_MS),
      0,
    );
    const choice = preferences.explicit[topic];
    const evidence = own.length;
    const lastInteraction = own.reduce<number | null>((latest, event) => Math.max(latest ?? 0, event.at), null);

    if (choice === 'mute') {
      return { topic, score: 0, confidence: 1, evidence, lastInteraction, origin: 'explicit', muted: true };
    }

    return {
      topic,
      score: choice === 'follow' ? Math.max(decayed, FOLLOW_FLOOR) : decayed,
      // A followed topic is certain; an inferred one is as sure as the amount of evidence behind it.
      confidence: choice === 'follow' ? 1 : 1 - Math.exp(-evidence / 5),
      evidence,
      lastInteraction,
      origin: choice === 'follow' ? 'explicit' : 'inferred',
      muted: false,
    };
  });

  return interests.sort((a, b) => b.score - a.score || contentTopics.indexOf(a.topic) - contentTopics.indexOf(b.topic));
}

/** How strongly an item about this topic should be favored, 0-1. */
export function interestWeight(interest: Interest | undefined): number {
  return !interest || interest.muted ? 0 : Math.min(1, interest.score / SATURATION);
}

/** Interests that are strong enough to act on (and to show as "yours"). */
export function activeInterests(interests: readonly Interest[]): Interest[] {
  return interests.filter((interest) => !interest.muted && (interest.origin === 'explicit' || interest.score >= 1.5));
}

/** What made a topic score the way it does, for "why am I seeing this". */
export function explainInterest(
  topic: ContentTopic,
  events: readonly ActivityEvent[],
): { type: ActivityType; count: number; lastAt: number }[] {
  const byType = new Map<ActivityType, { count: number; lastAt: number }>();

  for (const event of events) {
    if (event.topics.includes(topic)) {
      const current = byType.get(event.type);

      byType.set(event.type, { count: (current?.count ?? 0) + 1, lastAt: Math.max(current?.lastAt ?? 0, event.at) });
    }
  }

  return [...byType.entries()].map(([type, value]) => ({ type, ...value })).sort((a, b) => b.lastAt - a.lastAt);
}

// ---------------------------------------------------------------- tools

/**
 * Topics a tool signals interest in. Only categories that say something about a subject are mapped: most utilities are
 * "developer tools", which is a weak signal on purpose.
 */
export const toolCategoryTopics: Record<ToolCategory, readonly ContentTopic[]> = {
  [ToolCategory.Formatters]: [ContentTopic.DeveloperTools],
  [ToolCategory.Encoders]: [ContentTopic.DeveloperTools],
  [ToolCategory.Generators]: [ContentTopic.DeveloperTools],
  [ToolCategory.Converters]: [ContentTopic.DeveloperTools],
  [ToolCategory.Text]: [ContentTopic.DeveloperTools],
  [ToolCategory.Security]: [ContentTopic.Cybersecurity],
  [ToolCategory.Network]: [ContentTopic.DevOps, ContentTopic.Apis],
  [ToolCategory.Validators]: [ContentTopic.Backend],
  [ToolCategory.Math]: [],
  [ToolCategory.Geometry]: [],
  [ToolCategory.DateTime]: [],
  [ToolCategory.Ai]: [ContentTopic.ArtificialIntelligence, ContentTopic.McpAgents],
};
