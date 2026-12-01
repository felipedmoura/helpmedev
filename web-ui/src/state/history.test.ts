import {
  clearTool,
  emptyHistory,
  historyExcludedTools,
  MAX_ENTRIES_PER_TOOL,
  MAX_ENTRY_LENGTH,
  MAX_TOOLS,
  packFields,
  parseHistory,
  previewOf,
  recordEntry,
  setEnabled,
  unpackFields,
  type HistoryState,
} from './history';

const on: HistoryState = { enabled: true, tools: {} };

describe('input history', () => {
  it('records nothing while it is off', () => {
    expect(recordEntry(emptyHistory, 'json-formatter', '{"a":1}', 1)).toBe(emptyHistory);
  });

  it('records newest first, moves duplicates to the top and caps entries per tool', () => {
    let state = on;

    for (let index = 0; index < MAX_ENTRIES_PER_TOOL + 5; index += 1) {
      state = recordEntry(state, 'json-formatter', `{"n":${String(index)}}`, index);
    }

    expect(state.tools['json-formatter']).toHaveLength(MAX_ENTRIES_PER_TOOL);
    expect(state.tools['json-formatter']?.[0]?.text).toBe(`{"n":${String(MAX_ENTRIES_PER_TOOL + 4)}}`);

    const again = recordEntry(state, 'json-formatter', '{"n":7}', 99);

    expect(again.tools['json-formatter']?.[0]).toEqual({ text: '{"n":7}', at: 99 });
    expect(again.tools['json-formatter']).toHaveLength(MAX_ENTRIES_PER_TOOL);
  });

  it('skips empty, oversized, invalid-tool and credential inputs', () => {
    expect(recordEntry(on, 'json-formatter', '   ', 1)).toBe(on);
    expect(recordEntry(on, 'json-formatter', 'x'.repeat(MAX_ENTRY_LENGTH + 1), 1)).toBe(on);
    expect(recordEntry(on, '../etc', 'x', 1)).toBe(on);

    for (const id of historyExcludedTools) {
      expect(recordEntry(on, id, 'secret', 1)).toBe(on);
    }
  });

  it('keeps the most recently used tools when too many are stored', () => {
    let state = on;

    for (let index = 0; index < MAX_TOOLS + 3; index += 1) {
      state = recordEntry(state, `tool-${String(index)}`, 'x', index);
    }

    expect(Object.keys(state.tools)).toHaveLength(MAX_TOOLS);
    expect(state.tools['tool-0']).toBeUndefined();
    expect(state.tools[`tool-${String(MAX_TOOLS + 2)}`]).toBeDefined();
  });

  it('deletes everything when turned off, and one tool on request', () => {
    const state = recordEntry(recordEntry(on, 'a-tool', 'one', 1), 'b-tool', 'two', 2);

    expect(setEnabled(state, false)).toEqual(emptyHistory);
    expect(setEnabled(emptyHistory, true)).toEqual(on);
    expect(Object.keys(clearTool(state, 'a-tool').tools)).toEqual(['b-tool']);
    expect(clearTool(state, 'missing')).toBe(state);
  });

  it('treats stored data as untrusted', () => {
    expect(parseHistory(null)).toBe(emptyHistory);
    expect(parseHistory('{oops')).toBe(emptyHistory);
    expect(parseHistory('{"enabled":"yes"}')).toBe(emptyHistory);
    expect(parseHistory('{"enabled":false,"tools":{"a-tool":[{"text":"x","at":1}]}}')).toBe(emptyHistory);

    const parsed = parseHistory(
      JSON.stringify({
        enabled: true,
        tools: {
          'a-tool': [
            { text: 'ok', at: 1 },
            { text: 5, at: 1 },
            { text: '', at: 1 },
            { text: 'x'.repeat(MAX_ENTRY_LENGTH + 1), at: 1 },
            null,
          ],
          'jwt-decoder': [{ text: 'token', at: 1 }],
          '<script>': [{ text: 'x', at: 1 }],
          'b-tool': 'nope',
        },
      }),
    );

    expect(parsed).toEqual({ enabled: true, tools: { 'a-tool': [{ text: 'ok', at: 1 }] } });
  });

  it('previews long, multi-line text', () => {
    expect(previewOf('a\n  b\tc')).toBe('a b c');
    expect(previewOf('x'.repeat(100))).toHaveLength(80);
    expect(previewOf('x'.repeat(100)).endsWith('…')).toBe(true);
  });
});

describe('packed fields', () => {
  it('round-trips several fields and rejects other shapes', () => {
    const packed = packFields(['a "quoted" pattern', 'gi', 'line\nbreak', '']);

    expect(unpackFields(packed, 4)).toEqual(['a "quoted" pattern', 'gi', 'line\nbreak', '']);
    expect(unpackFields(packed, 3)).toBeNull();
    expect(unpackFields('plain text', 2)).toBeNull();
    expect(unpackFields('[1,2]', 2)).toBeNull();
  });

  it('is empty when every field is blank, so nothing is recorded', () => {
    expect(packFields(['', '  ', '\n'])).toBe('');
  });
});
