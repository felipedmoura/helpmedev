import { ContentKind } from '_enums/Content/ContentKind';
import { ContentTopic } from '_enums/Content/ContentTopic';
import { ToolCategory } from '_enums/Tool/ToolCategory';
import type { ToolManifest } from '_features/Tools/types';
import type { ContentItem } from '_models/Content';
import { computeInterests, defaultPreferences, type ActivityEvent, type Preferences } from '_state/interest-model';

import { rankForYou, recommendTools } from './recommend';

const now = Date.UTC(2026, 11, 1, 12);
const hoursAgo = (hours: number) => new Date(now - hours * 3_600_000).toISOString();

function item(id: string, topics: ContentTopic[], overrides: Partial<ContentItem> = {}): ContentItem {
  return {
    id,
    title: id,
    summary: null,
    summary_origin: null,
    url: `https://example.com/${id}`,
    kind: ContentKind.Article,
    topics: topics.map((topic) => ({ id: topic, label: topic })),
    technologies: [],
    author: null,
    language: null,
    published_at: hoursAgo(1),
    discovered_at: hoursAgo(1),
    quality: 0.6,
    source: { slug: 'blog', name: 'Blog', homepage_url: 'https://example.com' },
    sources: [],
    ...overrides,
  };
}

const interestsFor = (events: ActivityEvent[] = [], preferences: Preferences = defaultPreferences) =>
  computeInterests(events, preferences, now);
const opened = (topic: ContentTopic, count: number): ActivityEvent[] =>
  Array.from({ length: count }, () => ({ type: 'item_opened', at: now - 1000, topics: [topic] }));
const ids = (list: { item: ContentItem }[]) => list.map((entry) => entry.item.id);

describe('rankForYou', () => {
  it('without any signal ranks by quality and recency, and keeps everything', () => {
    const ranked = rankForYou(
      [
        item('old-good', [ContentTopic.Backend], { quality: 0.9, published_at: hoursAgo(24 * 10) }),
        item('new-ok', [ContentTopic.Frontend], { quality: 0.6 }),
        item('new-weak', [ContentTopic.Apis], { quality: 0.2 }),
      ],
      interestsFor(),
      now,
    );

    expect(ids(ranked)).toEqual(['new-ok', 'new-weak', 'old-good']);
    expect(ranked.every((entry) => entry.reasons.length === 0)).toBe(true);
  });

  it('favors topics the person uses, and says which', () => {
    const ranked = rankForYou(
      [item('a', [ContentTopic.Frontend]), item('b', [ContentTopic.Cybersecurity, ContentTopic.Backend])],
      interestsFor(opened(ContentTopic.Cybersecurity, 3)),
      now,
    );

    expect(ids(ranked)).toEqual(['b', 'a']);
    expect(ranked[0]?.reasons).toEqual([ContentTopic.Cybersecurity]);
  });

  it('lets a followed topic outrank slightly better content, but not far better content', () => {
    const follow: Preferences = { enabled: true, explicit: { [ContentTopic.Databases]: 'follow' } };
    const interests = interestsFor([], follow);

    expect(
      ids(
        rankForYou(
          [
            item('plain', [ContentTopic.Apis], { quality: 0.7 }),
            item('followed', [ContentTopic.Databases], { quality: 0.55 }),
          ],
          interests,
          now,
        ),
      ),
    ).toEqual(['followed', 'plain']);
    expect(
      ids(
        rankForYou(
          [
            item('great', [ContentTopic.Apis], { quality: 0.95 }),
            item('followed', [ContentTopic.Databases], { quality: 0.3 }),
          ],
          interests,
          now,
        ),
      ),
    ).toEqual(['great', 'followed']);
  });

  it('leaves out anything about a muted topic, even with other topics it likes', () => {
    const preferences: Preferences = {
      enabled: true,
      explicit: { [ContentTopic.Frontend]: 'mute', [ContentTopic.Backend]: 'follow' },
    };
    const ranked = rankForYou(
      [item('hidden', [ContentTopic.Backend, ContentTopic.Frontend]), item('shown', [ContentTopic.Backend])],
      interestsFor([], preferences),
      now,
    );

    expect(ids(ranked)).toEqual(['shown']);
  });

  it('decays with age: yesterday beats last month when everything else is equal', () => {
    const ranked = rankForYou(
      [
        item('month', [ContentTopic.Apis], { published_at: hoursAgo(24 * 30) }),
        item('day', [ContentTopic.Apis], { published_at: hoursAgo(24) }),
      ],
      interestsFor(),
      now,
    );

    expect(ids(ranked)).toEqual(['day', 'month']);
  });

  it('uses the discovery date for an item the source did not date', () => {
    const ranked = rankForYou(
      [
        item('undated', [ContentTopic.Apis], { published_at: null, discovered_at: hoursAgo(2) }),
        item('dated', [ContentTopic.Apis], { published_at: hoursAgo(24 * 20) }),
      ],
      interestsFor(),
      now,
    );

    expect(ids(ranked)).toEqual(['undated', 'dated']);
  });

  it('does not let one source fill the top of the feed', () => {
    const items = [
      ...Array.from({ length: 6 }, (_, index) =>
        item(`loud-${String(index)}`, [ContentTopic.Backend], { quality: 0.9 }),
      ),
      item('quiet', [ContentTopic.Backend], {
        quality: 0.5,
        source: { slug: 'other', name: 'Other', homepage_url: 'https://other.example' },
      }),
    ];

    const ranked = ids(rankForYou(items, interestsFor(), now));

    expect(ranked.indexOf('quiet')).toBe(3);
    expect(ranked).toHaveLength(7);
  });

  it('is deterministic and respects the limit', () => {
    const items = Array.from({ length: 10 }, (_, index) =>
      item(`i-${String(index)}`, [ContentTopic.Apis], { source: null }),
    );

    expect(ids(rankForYou(items, interestsFor(), now, 4))).toEqual(
      ids(rankForYou([...items].reverse(), interestsFor(), now, 4)),
    );
    expect(rankForYou(items, interestsFor(), now, 4)).toHaveLength(4);
  });
});

function tool(id: string, category: ToolCategory): ToolManifest {
  return { id, category } as ToolManifest;
}

describe('recommendTools', () => {
  const catalog = [
    tool('jwt', ToolCategory.Security),
    tool('hash', ToolCategory.Security),
    tool('dns', ToolCategory.Network),
    tool('circle', ToolCategory.Geometry),
    tool('prompt', ToolCategory.Ai),
  ];

  it('suggests nothing until there is a signal', () => {
    expect(recommendTools(catalog, interestsFor(), new Set())).toEqual([]);
    // One tool open is not an interest yet.
    expect(
      recommendTools(
        catalog,
        interestsFor([{ type: 'tool_opened', at: now, topics: [ContentTopic.Cybersecurity] }]),
        new Set(),
      ),
    ).toEqual([]);
  });

  it('suggests tools of the categories that match, never ones the person already sees', () => {
    const interests = interestsFor(opened(ContentTopic.Cybersecurity, 3));

    expect(recommendTools(catalog, interests, new Set()).map((entry) => entry.id)).toEqual(['hash', 'jwt']);
    expect(recommendTools(catalog, interests, new Set(['jwt'])).map((entry) => entry.id)).toEqual(['hash']);
  });

  it('follows what a person chose, and never suggests for a muted topic', () => {
    const follow: Preferences = {
      enabled: true,
      explicit: { [ContentTopic.ArtificialIntelligence]: 'follow', [ContentTopic.Cybersecurity]: 'mute' },
    };
    const interests = interestsFor(opened(ContentTopic.Cybersecurity, 5), follow);

    expect(recommendTools(catalog, interests, new Set()).map((entry) => entry.id)).toEqual(['prompt']);
  });

  it('never suggests tools of categories that say nothing about a subject', () => {
    expect(
      recommendTools(catalog, interestsFor(opened(ContentTopic.Apis, 4)), new Set()).map((entry) => entry.id),
    ).toEqual(['dns']);
  });
});
