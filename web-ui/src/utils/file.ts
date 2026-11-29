export const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_BINARY_FILE_BYTES = 128 * 1024 * 1024;

export type FileFailure = 'tooLarge' | 'binary' | 'unreadable';
export type FileResult<T> = { ok: true; value: T; name: string } | { ok: false; reason: FileFailure };

/** Reads a file as UTF-8 text. Everything stays in the browser; binary files (NUL bytes) are rejected. */
export async function readTextFile(file: File, maxBytes = MAX_TEXT_FILE_BYTES): Promise<FileResult<string>> {
  if (file.size > maxBytes) {
    return { ok: false, reason: 'tooLarge' };
  }

  try {
    const text = await file.text();

    return text.includes('\u0000') ? { ok: false, reason: 'binary' } : { ok: true, value: text, name: file.name };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}

export async function readBytesFile(
  file: File,
  maxBytes = MAX_BINARY_FILE_BYTES,
): Promise<FileResult<Uint8Array<ArrayBuffer>>> {
  if (file.size > maxBytes) {
    return { ok: false, reason: 'tooLarge' };
  }

  try {
    return { ok: true, value: new Uint8Array(await file.arrayBuffer()), name: file.name };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}

export function formatBytes(size: number): string {
  if (size < 1024) {
    return `${String(size)} B`;
  }

  const units = ['KB', 'MB', 'GB'];
  let value = size / 1024;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit] ?? 'GB'}`;
}
