import { ContentTopic } from '_enums/Content/ContentTopic';
import { ToolCategory } from '_enums/Tool/ToolCategory';

import {
  activeInterests,
  appendEvent,
  computeInterests,
  defaultPreferences,
  explainInterest,
  FOLLOW_FLOOR,
  HALF_LIFE_MS,
  interestWeight,
  MAX_EVENTS,
  parseActivity,
  parsePreferences,
  RETENTION_MS,
  toolCategoryTopics,
  type ActivityEvent,
  type Preferences,
} from './interest-model';

const now = Date.UTC(2026, 11, 1, 12);
const event = (type: ActivityEvent['type'], topics: ContentTopic[], ago = 0): ActivityEvent => ({
  type,
  topics,
  at: now - ago,
});
const get = (events: ActivityEvent[], topic: ContentTopic, preferences: Preferences = defaultPreferences) =>
  computeInterests(events, preferences, now).find((interest) => interest.topic === topic);

describe('interest scoring', () => {
  it('has an entry for every topic, all zero without evidence', () => {
    const interests = computeInterests([], defaultPreferences, now);

    expect(interests).toHaveLength(17);
    expect(interests.every((interest) => interest.score === 0 && interest.confidence === 0)).toBe(true);
    expect(interests.every((interest) => interest.origin === 'inferred' && !interest.muted)).toBe(true);
  });

  it('weighs what a person did, not just that they did something', () => {
    const opened = get([event('tool_opened', [ContentTopic.Backend])], ContentTopic.Backend);
    const starred = get([event('favorite_added', [ContentTopic.Backend])], ContentTopic.Backend);

    expect(opened?.score).toBe(1);
    expect(starred?.score).toBe(3);
  });

  it('counts recent behavior more than old behavior: the score halves every two weeks', () => {
    const fresh = get([event('item_opened', [ContentTopic.DevOps])], ContentTopic.DevOps)?.score ?? 0;
    const old = get([event('item_opened', [ContentTopic.DevOps], HALF_LIFE_MS)], ContentTopic.DevOps)?.score ?? 0;
    const older = get([event('item_opened', [ContentTopic.DevOps], 2 * HALF_LIFE_MS)], ContentTopic.DevOps)?.score ?? 0;

    expect(fresh).toBeCloseTo(2);
    expect(old).toBeCloseTo(1);
    expect(older).toBeCloseTo(0.5);
  });

  it('puts a recent habit above an older, bigger one', () => {
    const events = [
      ...Array.from({ length: 6 }, () => event('item_opened', [ContentTopic.Frontend], 60 * 86_400_000)),
      event('item_opened', [ContentTopic.Cybersecurity]),
      event('item_opened', [ContentTopic.Cybersecurity]),
    ];

    expect(computeInterests(events, defaultPreferences, now)[0]?.topic).toBe(ContentTopic.Cybersecurity);
  });

  it('grows confidence with evidence, never past 1', () => {
    const confidence = (count: number) =>
      get(
        Array.from({ length: count }, () => event('tool_opened', [ContentTopic.Apis])),
        ContentTopic.Apis,
      )?.confidence ?? 0;

    expect(confidence(1)).toBeCloseTo(0.18, 2);
    expect(confidence(5)).toBeCloseTo(0.63, 2);
    expect(confidence(5)).toBeGreaterThan(confidence(1));
    expect(confidence(40)).toBeLessThanOrEqual(1);
  });

  it('records the last interaction and the number of events', () => {
    const interest = get(
      [event('tool_opened', [ContentTopic.Apis], 5000), event('item_opened', [ContentTopic.Apis], 1000)],
      ContentTopic.Apis,
    );

    expect(interest?.evidence).toBe(2);
    expect(interest?.lastInteraction).toBe(now - 1000);
    expect(get([], ContentTopic.Apis)?.lastInteraction).toBeNull();
  });

  it('ranks ties in a fixed order, so the result never depends on input order', () => {
    const a = computeInterests(
      [event('tool_opened', [ContentTopic.Backend, ContentTopic.Frontend])],
      defaultPreferences,
      now,
    );
    const b = computeInterests(
      [event('tool_opened', [ContentTopic.Frontend, ContentTopic.Backend])],
      defaultPreferences,
      now,
    );

    expect(a.map((i) => i.topic)).toEqual(b.map((i) => i.topic));
  });
});

describe('explicit choices', () => {
  it('lets a person follow a topic: a floor that does not fade, and full confidence', () => {
    const follow: Preferences = { enabled: true, explicit: { [ContentTopic.Databases]: 'follow' } };
    const none = get([], ContentTopic.Databases, follow);
    const faded = get(
      [event('item_opened', [ContentTopic.Databases], 400 * 86_400_000)],
      ContentTopic.Databases,
      follow,
    );

    expect(none).toMatchObject({ score: FOLLOW_FLOOR, confidence: 1, origin: 'explicit', muted: false });
    expect(faded?.score).toBe(FOLLOW_FLOOR);
    expect(get([event('favorite_added', [ContentTopic.Databases])], ContentTopic.Databases, follow)?.score).toBeCloseTo(
      3,
    );
  });

  it('lets a followed topic still grow with real use', () => {
    const follow: Preferences = { enabled: true, explicit: { [ContentTopic.Databases]: 'follow' } };
    const events = Array.from({ length: 4 }, () => event('favorite_added', [ContentTopic.Databases]));

    expect(get(events, ContentTopic.Databases, follow)?.score).toBe(12);
  });

  it('lets a person mute a topic whatever they did', () => {
    const mute: Preferences = { enabled: true, explicit: { [ContentTopic.Frontend]: 'mute' } };
    const interest = get(
      Array.from({ length: 10 }, () => event('item_opened', [ContentTopic.Frontend])),
      ContentTopic.Frontend,
      mute,
    );

    expect(interest).toMatchObject({ score: 0, muted: true, origin: 'explicit' });
    expect(interestWeight(interest)).toBe(0);
  });

  it('treats a topic as active when followed or clearly used, and never when muted', () => {
    const preferences: Preferences = {
      enabled: true,
      explicit: { [ContentTopic.Databases]: 'follow', [ContentTopic.Frontend]: 'mute' },
    };
    const events = [
      event('item_opened', [ContentTopic.Backend]),
      event('tool_opened', [ContentTopic.Apis]),
      event('item_opened', [ContentTopic.Frontend]),
    ];
    const active = activeInterests(computeInterests(events, preferences, now)).map((i) => i.topic);

    expect(active).toContain(ContentTopic.Databases);
    expect(active).toContain(ContentTopic.Backend);
    // One tool open (weight 1) is not enough to call it an interest.
    expect(active).not.toContain(ContentTopic.Apis);
    expect(active).not.toContain(ContentTopic.Frontend);
  });

  it('weighs interests between 0 and 1', () => {
    expect(interestWeight(undefined)).toBe(0);
    expect(interestWeight(get([event('favorite_added', [ContentTopic.Apis])], ContentTopic.Apis))).toBeCloseTo(0.5);
    expect(
      interestWeight(
        get(
          Array.from({ length: 20 }, () => event('favorite_added', [ContentTopic.Apis])),
          ContentTopic.Apis,
        ),
      ),
    ).toBe(1);
  });
});

describe('explanations', () => {
  it('say what made a topic score, newest first', () => {
    const events = [
      event('tool_opened', [ContentTopic.Cybersecurity], 9000),
      event('item_opened', [ContentTopic.Cybersecurity], 1000),
      event('item_opened', [ContentTopic.Cybersecurity], 3000),
      event('item_opened', [ContentTopic.Backend]),
    ];

    expect(explainInterest(ContentTopic.Cybersecurity, events)).toEqual([
      { type: 'item_opened', count: 2, lastAt: now - 1000 },
      { type: 'tool_opened', count: 1, lastAt: now - 9000 },
    ]);
    expect(explainInterest(ContentTopic.Databases, events)).toEqual([]);
  });
});

describe('recording', () => {
  it('appends, keeps at most MAX_EVENTS and drops events past retention', () => {
    let events: ActivityEvent[] = [event('tool_opened', [ContentTopic.Backend], RETENTION_MS + 1)];

    for (let index = 0; index < MAX_EVENTS + 20; index += 1) {
      events = appendEvent(events, event('item_opened', [ContentTopic.Apis], index), now);
    }

    expect(events).toHaveLength(MAX_EVENTS);
    expect(events.every((entry) => now - entry.at <= RETENTION_MS)).toBe(true);
  });

  it('ignores events without a topic and limits topics per event', () => {
    expect(appendEvent([], event('tool_opened', []), now)).toEqual([]);
    expect(appendEvent([], event('item_opened', [...Object.values(ContentTopic)]), now)[0]?.topics).toHaveLength(5);
  });
});

describe('stored data is untrusted', () => {
  it('survives anything in storage', () => {
    for (const raw of [null, '', 'nope', '{}', '[]', '"x"', '123', 'null', '[1,null,"a",{}]']) {
      expect(parseActivity(raw, now)).toEqual([]);
      expect(parsePreferences(raw)).toEqual(defaultPreferences);
    }
  });

  it('keeps valid events and drops forged, future, ancient and unknown ones', () => {
    const raw = JSON.stringify([
      { type: 'item_opened', at: now - 1000, topics: ['backend', 'not-a-topic', 7] },
      { type: 'exfiltrate', at: now - 1000, topics: ['backend'] },
      { type: 'item_opened', at: now + 86_400_000, topics: ['backend'] },
      { type: 'item_opened', at: now - RETENTION_MS - 1, topics: ['backend'] },
      { type: 'item_opened', at: 'yesterday', topics: ['backend'] },
      { type: 'item_opened', at: now - 1000, topics: ['not-a-topic'] },
      { type: 'item_opened', at: now - 1000 },
    ]);

    expect(parseActivity(raw, now)).toEqual([{ type: 'item_opened', at: now - 1000, topics: ['backend'] }]);
  });

  it('reads preferences, ignoring unknown topics and choices', () => {
    const raw = JSON.stringify({
      enabled: false,
      explicit: { backend: 'follow', frontend: 'mute', bogus: 'follow', devops: 'maybe' },
    });

    expect(parsePreferences(raw)).toEqual({ enabled: false, explicit: { backend: 'follow', frontend: 'mute' } });
    expect(parsePreferences(JSON.stringify({ explicit: {} })).enabled).toBe(true);
  });
});

describe('tool categories', () => {
  it('map every category, and the mapped topics exist', () => {
    for (const category of Object.values(ToolCategory)) {
      expect(toolCategoryTopics).toHaveProperty(category);
    }

    expect(
      Object.values(toolCategoryTopics)
        .flat()
        .every((topic) => Object.values(ContentTopic).includes(topic)),
    ).toBe(true);
  });
});
