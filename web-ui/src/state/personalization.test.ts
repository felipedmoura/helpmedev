import { ContentTopic } from '_enums/Content/ContentTopic';

import { activityStorageKey, preferencesStorageKey } from './interest-model';
import { readSnapshot, recordActivity, resetProfile, savePreferences, stateFrom } from './personalization';

const start = Date.UTC(2026, 11, 1, 12);
let clock = start;
/** Each action happens later than the last, as in real life (the double-click guard is shared module state). */
const later = (ms = 10_000) => (clock += ms);
const stored = () => stateFrom(readSnapshot(), clock + 1000);

beforeEach(() => {
  localStorage.clear();
});

describe('recording', () => {
  it('stores the kind of action and its topics, and nothing else', () => {
    const at = later();
    recordActivity('item_opened', [ContentTopic.Backend, ContentTopic.Apis], at);

    expect(JSON.parse(localStorage.getItem(activityStorageKey) ?? '[]')).toEqual([
      { type: 'item_opened', at, topics: ['backend', 'apis'] },
    ]);
  });

  it('records nothing while personalization is off, and starts again when it is turned on', () => {
    savePreferences((current) => ({ ...current, enabled: false }));
    recordActivity('item_opened', [ContentTopic.Backend], later());

    expect(localStorage.getItem(activityStorageKey)).toBeNull();

    savePreferences((current) => ({ ...current, enabled: true }));
    recordActivity('item_opened', [ContentTopic.Backend], later());

    expect(stored().events).toHaveLength(1);
  });

  it('counts a double click once, but two real actions twice', () => {
    const first = later();

    recordActivity('item_opened', [ContentTopic.DevOps], first);
    recordActivity('item_opened', [ContentTopic.DevOps], first + 500);
    recordActivity('item_opened', [ContentTopic.DevOps], later());
    recordActivity('topic_explored', [ContentTopic.DevOps], clock + 100);

    expect(stored().events.map((event) => event.type)).toEqual(['item_opened', 'item_opened', 'topic_explored']);
  });

  it('ignores actions without a topic', () => {
    recordActivity('tool_opened', [], later());

    expect(localStorage.getItem(activityStorageKey)).toBeNull();
  });

  it('never throws when storage is blocked', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => {
      recordActivity('item_opened', [ContentTopic.Backend], later());
      savePreferences((current) => current);
    }).not.toThrow();

    blocked.mockRestore();
  });
});

describe('reset', () => {
  it('forgets what was learned and what was chosen, but not whether personalization is on', () => {
    savePreferences(() => ({ enabled: false, explicit: { [ContentTopic.Backend]: 'follow' } }));
    localStorage.setItem(activityStorageKey, JSON.stringify([{ type: 'item_opened', at: clock, topics: ['apis'] }]));

    resetProfile();

    expect(localStorage.getItem(activityStorageKey)).toBeNull();
    expect(JSON.parse(localStorage.getItem(preferencesStorageKey) ?? '{}')).toEqual({ enabled: false, explicit: {} });
    expect(stored().interests.every((interest) => interest.score === 0)).toBe(true);
  });
});

describe('snapshot', () => {
  it('changes whenever either stored value does, and is stable otherwise', () => {
    const empty = readSnapshot();

    expect(readSnapshot()).toBe(empty);

    recordActivity('item_opened', [ContentTopic.Backend], later());
    const withActivity = readSnapshot();

    savePreferences((current) => ({ ...current, enabled: false }));

    expect(withActivity).not.toBe(empty);
    expect(readSnapshot()).not.toBe(withActivity);
  });
});
