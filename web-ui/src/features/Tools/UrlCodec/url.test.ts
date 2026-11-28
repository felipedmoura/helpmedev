import { decodeUrl, encodeUrl, parseUrl } from '_features/Tools/UrlCodec/url';

describe('encodeUrl', () => {
  it('encodes components and full URIs differently', () => {
    expect(encodeUrl('a b&c=d/é', 'component')).toBe('a%20b%26c%3Dd%2F%C3%A9');
    expect(encodeUrl('https://x.dev/a b?q=é&r=1', 'uri')).toBe('https://x.dev/a%20b?q=%C3%A9&r=1');
  });
});

describe('decodeUrl', () => {
  it('decodes percent-encoding, optionally treating + as space', () => {
    expect(decodeUrl('a%20b+c%C3%A9', false)).toEqual({ ok: true, output: 'a b+cé' });
    expect(decodeUrl('a%20b+c', true)).toEqual({ ok: true, output: 'a b c' });
  });

  it('rejects malformed sequences', () => {
    expect(decodeUrl('%E0%A4%A', false)).toEqual({ ok: false });
  });
});

describe('parseUrl', () => {
  it('splits an absolute URL', () => {
    expect(parseUrl(' https://user@api.example.com:8443/v1/items?q=a%20b&tag=x&tag=y#top ')).toEqual({
      protocol: 'https:',
      username: 'user',
      host: 'api.example.com',
      port: '8443',
      pathname: '/v1/items',
      search: '?q=a%20b&tag=x&tag=y',
      hash: '#top',
      params: [
        ['q', 'a b'],
        ['tag', 'x'],
        ['tag', 'y'],
      ],
    });
  });

  it('ignores relative or invalid input', () => {
    expect(parseUrl('/v1/items?q=1')).toBeNull();
    expect(parseUrl('hello world')).toBeNull();
  });
});
