import { RoadmapStatus } from '_enums/RoadmapStatus';
import type { RoadmapItem } from '_models/Roadmap';

import { filterByTag, formatShipped, groupByStatus, progressOf, suggestionUrl, tagsOf } from './board';

const item = (slug: string, status: RoadmapStatus, tags: string[] = []): RoadmapItem => ({
  slug,
  status,
  title: slug,
  summary: '',
  tags,
  issue_url: null,
  shipped_on: null,
  votes: 0,
  votable: status !== RoadmapStatus.Done,
});

const items = [
  item('a', RoadmapStatus.Idea, ['x']),
  item('b', RoadmapStatus.Planned, ['x', 'y']),
  item('c', RoadmapStatus.Done, ['y']),
  item('d', RoadmapStatus.Done, ['z', 'y']),
];

describe('roadmap board helpers', () => {
  it('groups by status, keeping every column', () => {
    const groups = groupByStatus(items);

    expect(groups[RoadmapStatus.Done].map((entry) => entry.slug)).toEqual(['c', 'd']);
    expect(groups[RoadmapStatus.InProgress]).toEqual([]);
  });

  it('lists tags by popularity and filters by tag', () => {
    expect(tagsOf(items)).toEqual(['y', 'x', 'z']);
    expect(filterByTag(items, 'z').map((entry) => entry.slug)).toEqual(['d']);
    expect(filterByTag(items, undefined)).toHaveLength(4);
  });

  it('counts progress per status', () => {
    expect(progressOf(items)).toEqual({
      total: 4,
      counts: { idea: 1, planned: 1, in_progress: 0, done: 2 },
    });
  });

  it('builds a pre-filled issue link only for https repositories', () => {
    const url = suggestionUrl('https://github.com/acme/helpmedev/', 'Idea: ', 'What & why?');

    expect(url).toBe('https://github.com/acme/helpmedev/issues/new?labels=idea&title=Idea%3A+&body=What+%26+why%3F');
    expect(suggestionUrl(undefined, 'a', 'b')).toBeUndefined();
    expect(suggestionUrl('http://insecure.example', 'a', 'b')).toBeUndefined();
    expect(suggestionUrl('javascript:alert(1)', 'a', 'b')).toBeUndefined();
  });

  it('formats calendar dates without shifting the day', () => {
    expect(formatShipped('2026-11-29', 'en')).toBe('Nov 29, 2026');
    expect(formatShipped('nonsense', 'en')).toBe('nonsense');
  });
});
