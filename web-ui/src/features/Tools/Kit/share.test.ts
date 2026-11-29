import type { OptionDef } from '_features/Tools/Kit/option-values';

import { buildShareUrl, decodeShare, encodeShare } from './share';

const options: readonly OptionDef[] = [
  { key: 'formatted', label: 'f', kind: 'checkbox', default: true },
  { key: 'mode', label: 'm', kind: 'select', default: 'a', choices: [{ value: 'a' }, { value: 'b' }] },
  { key: 'size', label: 's', kind: 'number', default: 5, min: 1, max: 10 },
  { key: 'name', label: 'n', kind: 'text', default: '' },
  { key: 'day', label: 'd', kind: 'date', default: '' },
];

describe('share state', () => {
  it('round-trips options, count and input, omitting defaults', () => {
    const values = { formatted: false, mode: 'b', size: 5, name: 'a&b=c', day: '2026-01-31' };
    const fragment = encodeShare({ options, values, count: 7, input: 'héllo #1' });

    expect(fragment).not.toContain('size=');
    expect(decodeShare(`#${fragment}`, options)).toEqual({ values, count: 7, input: 'héllo #1' });
  });

  it('falls back to defaults for unknown, malformed or out-of-range values', () => {
    const state = decodeShare('#mode=zzz&size=999&formatted=maybe&day=tomorrow&evil=1&_n=abc', options);

    expect(state.values).toEqual({ formatted: true, mode: 'a', size: 10, name: '', day: '' });
    expect(state.count).toBeUndefined();
  });

  it('ignores inputs that are too long', () => {
    expect(decodeShare(`#_i=${'x'.repeat(7000)}`, options).input).toBeUndefined();
  });

  it('builds a link without a fragment when everything is default', () => {
    expect(buildShareUrl('https://x.dev', '/tools/uuid', { options, values: decodeShare('', options).values })).toBe(
      'https://x.dev/tools/uuid',
    );
  });
});
