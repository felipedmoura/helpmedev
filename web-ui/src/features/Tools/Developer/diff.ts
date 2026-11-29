export type DiffType = 'equal' | 'add' | 'remove';

export interface DiffLine {
  type: DiffType;
  text: string;
  /** 1-based line numbers in the original and the changed text (absent on the side where the line does not exist). */
  left?: number;
  right?: number;
}

export interface DiffOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
}

export type DiffResult =
  { ok: true; lines: DiffLine[]; added: number; removed: number } | { ok: false; error: 'tooLarge' };

const MAX_CELLS = 4_000_000;

const splitLines = (text: string): string[] => (text === '' ? [] : text.replace(/\r\n?/g, '\n').split('\n'));

/** Line diff by longest common subsequence, after trimming the common head and tail. */
export function diffLines(original: string, changed: string, options: DiffOptions): DiffResult {
  const a = splitLines(original);
  const b = splitLines(changed);
  const key = (line: string): string => {
    let value = options.ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line;

    if (options.ignoreCase) {
      value = value.toLowerCase();
    }

    return value;
  };

  let head = 0;

  while (head < a.length && head < b.length && key(a[head] ?? '') === key(b[head] ?? '')) {
    head += 1;
  }

  let tail = 0;

  while (
    tail < a.length - head &&
    tail < b.length - head &&
    key(a[a.length - 1 - tail] ?? '') === key(b[b.length - 1 - tail] ?? '')
  ) {
    tail += 1;
  }

  const midA = a.slice(head, a.length - tail);
  const midB = b.slice(head, b.length - tail);
  const rows = midA.length + 1;
  const cols = midB.length + 1;

  if (rows * cols > MAX_CELLS) {
    return { ok: false, error: 'tooLarge' };
  }

  const table = new Uint32Array(rows * cols);

  for (let i = midA.length - 1; i >= 0; i -= 1) {
    for (let j = midB.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] =
        key(midA[i] ?? '') === key(midB[j] ?? '')
          ? (table[(i + 1) * cols + j + 1] ?? 0) + 1
          : Math.max(table[(i + 1) * cols + j] ?? 0, table[i * cols + j + 1] ?? 0);
    }
  }

  const lines: DiffLine[] = [];
  let left = 1;
  let right = 1;
  const push = (type: DiffType, text: string) => {
    lines.push({
      type,
      text,
      left: type === 'add' ? undefined : left,
      right: type === 'remove' ? undefined : right,
    });
    if (type !== 'add') {
      left += 1;
    }
    if (type !== 'remove') {
      right += 1;
    }
  };

  a.slice(0, head).forEach((line) => {
    push('equal', line);
  });

  let i = 0;
  let j = 0;

  while (i < midA.length || j < midB.length) {
    if (i < midA.length && j < midB.length && key(midA[i] ?? '') === key(midB[j] ?? '')) {
      push('equal', midB[j] ?? '');
      i += 1;
      j += 1;
    } else if (
      j >= midB.length ||
      (i < midA.length && (table[(i + 1) * cols + j] ?? 0) >= (table[i * cols + j + 1] ?? 0))
    ) {
      push('remove', midA[i] ?? '');
      i += 1;
    } else {
      push('add', midB[j] ?? '');
      j += 1;
    }
  }

  b.slice(b.length - tail).forEach((line) => {
    push('equal', line);
  });

  return {
    ok: true,
    lines,
    added: lines.filter((line) => line.type === 'add').length,
    removed: lines.filter((line) => line.type === 'remove').length,
  };
}

/** Unified-diff text (without file headers) with 3 lines of context, for copying into a patch or a review. */
export function toUnifiedDiff(lines: readonly DiffLine[], context = 3): string {
  const changed = lines.map((line) => line.type !== 'equal');
  const keep = lines.map((_line, index) =>
    changed.slice(Math.max(0, index - context), index + context + 1).some(Boolean),
  );
  const output: string[] = [];

  lines.forEach((line, index) => {
    if (!keep[index]) {
      if (keep[index - 1]) {
        output.push('…');
      }

      return;
    }

    output.push(`${line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}${line.text}`);
  });

  return output.join('\n');
}
