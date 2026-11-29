import { formatBytes, readBytesFile, readTextFile } from './file';

describe('file helpers', () => {
  it('reads text files', async () => {
    const result = await readTextFile(new File(['héllo'], 'a.txt'));

    expect(result).toEqual({ ok: true, value: 'héllo', name: 'a.txt' });
  });

  it('rejects oversized and binary files', async () => {
    expect(await readTextFile(new File(['abcdef'], 'a.txt'), 3)).toEqual({ ok: false, reason: 'tooLarge' });
    expect(await readTextFile(new File(['a\u0000b'], 'a.bin'))).toEqual({ ok: false, reason: 'binary' });
    expect(await readBytesFile(new File(['abcdef'], 'a.bin'), 3)).toEqual({ ok: false, reason: 'tooLarge' });
  });

  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
