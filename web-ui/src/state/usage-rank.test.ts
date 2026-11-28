import {
  DAY_MS,
  MAX_PINNED,
  MAX_TRACKED_TOOLS,
  RETENTION_DAYS,
  emptyUsage,
  frecency,
  parseUsage,
  prune,
  rankFrequent,
  rankRecent,
  recordOpen,
  togglePin,
} from '_state/usage-rank';

const NOW = 100 * DAY_MS;

describe('recordOpen', () => {
  it('counts opens per day and tracks recency', () => {
    let state = recordOpen(emptyUsage(), 'json', NOW);
    state = recordOpen(state, 'json', NOW + 1000);

    expect(state.tools.json).toMatchObject({ count: 2, lastUsedAt: NOW + 1000 });
    expect(Object.values(state.tools.json?.days ?? {})).toEqual([2]);
  });

  it('keeps at most MAX_TRACKED_TOOLS, dropping the least recently used', () => {
    let state = emptyUsage();
    for (let i = 0; i < MAX_TRACKED_TOOLS + 5; i++) {
      state = recordOpen(state, `tool-${i}`, NOW + i);
    }

    expect(Object.keys(state.tools)).toHaveLength(MAX_TRACKED_TOOLS);
    expect(state.tools['tool-0']).toBeUndefined();
  });
});

describe('frecency', () => {
  it('halves after the half-life and expires after the retention window', () => {
    const usage = { count: 1, lastUsedAt: NOW, days: { [String(100)]: 1 } };

    expect(frecency(usage, NOW)).toBeCloseTo(1);
    expect(frecency(usage, NOW + 7 * DAY_MS)).toBeCloseTo(0.5);
    expect(frecency(usage, NOW + (RETENTION_DAYS + 1) * DAY_MS)).toBe(0);
  });

  it('ranks frequent tools above a single recent open', () => {
    let state = emptyUsage();
    for (let i = 0; i < 5; i++) {
      state = recordOpen(state, 'regex', NOW - 2 * DAY_MS + i);
    }
    state = recordOpen(state, 'uuid', NOW);

    expect(rankFrequent(state, NOW, 2)).toEqual(['regex', 'uuid']);
    expect(rankRecent(state, 2)).toEqual(['uuid', 'regex']);
  });
});

describe('prune', () => {
  it('drops expired buckets, unknown tools and unknown pins', () => {
    let state = recordOpen(emptyUsage(), 'old', NOW - (RETENTION_DAYS + 5) * DAY_MS);
    state = recordOpen(state, 'gone', NOW);
    state = recordOpen(state, 'json', NOW);
    state = { ...state, pinned: ['json', 'gone'] };

    const result = prune(state, NOW, new Set(['json', 'old']));

    expect(Object.keys(result.tools)).toEqual(['json']);
    expect(result.pinned).toEqual(['json']);
  });
});

describe('togglePin', () => {
  it('pins in order, unpins, and caps the list', () => {
    let state = togglePin(togglePin(emptyUsage(), 'a'), 'b');
    expect(state.pinned).toEqual(['a', 'b']);
    expect(togglePin(state, 'a').pinned).toEqual(['b']);

    state = emptyUsage();
    for (let i = 0; i < MAX_PINNED + 2; i++) {
      state = togglePin(state, `t${i}`);
    }
    expect(state.pinned).toHaveLength(MAX_PINNED);
  });
});

describe('parseUsage', () => {
  it('returns empty state for missing, corrupt or foreign data', () => {
    expect(parseUsage(null)).toEqual(emptyUsage());
    expect(parseUsage('{nope')).toEqual(emptyUsage());
    expect(parseUsage('{"version":2}')).toEqual(emptyUsage());
  });

  it('keeps valid entries and discards malformed ones', () => {
    const raw = JSON.stringify({
      version: 1,
      tools: { ok: { count: 1, lastUsedAt: 5, days: { '100': 1, x: 2 } }, bad: { count: 'a' } },
      pinned: ['ok', 3, 'ok'],
    });

    expect(parseUsage(raw)).toEqual({
      version: 1,
      tools: { ok: { count: 1, lastUsedAt: 5, days: { '100': 1 } } },
      pinned: ['ok'],
    });
  });
});
