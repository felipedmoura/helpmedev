import { normalizeIpInput } from './ip';

describe('normalizeIpInput', () => {
  it.each([
    [' 1.1.1.1 ', '1.1.1.1'],
    ['1.1.1.1:53', '1.1.1.1'],
    ['http://8.8.8.8/path', '8.8.8.8'],
    ['[2606:4700:4700::1111]:443', '2606:4700:4700::1111'],
    ['2606:4700:4700::1111', '2606:4700:4700::1111'],
    ['2606:4700:4700::1111/64', '2606:4700:4700::1111'],
    ['2001:DB8::1', '2001:db8::1'],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeIpInput(input)).toBe(expected);
  });
});
