export const regexFlags = ['g', 'i', 'm', 's', 'u', 'y'] as const;

export type RegexFlag = (typeof regexFlags)[number];

export interface RegexMatch {
  index: number;
  value: string;
  /** Capture groups in order; `name` is set for named groups. */
  groups: { name: string | null; value: string | null }[];
}

export interface RegexRequest {
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
}

export type RegexResult =
  | { ok: true; matches: RegexMatch[]; truncated: boolean; replaced: string | null }
  | { ok: false; error: 'syntax'; message: string }
  | { ok: false; error: 'timeout' };

export const MAX_MATCHES = 1000;

/**
 * Runs a regular expression against text. Pure and synchronous: callers run it
 * in a Web Worker so pathological patterns cannot freeze the page.
 */
export function evaluateRegex({ pattern, flags, text, replacement }: RegexRequest): RegexResult {
  let regex: RegExp;

  try {
    regex = new RegExp(pattern, flags);
  } catch (error) {
    return { ok: false, error: 'syntax', message: error instanceof Error ? error.message : String(error) };
  }

  const names = groupNames(pattern);
  const matches: RegexMatch[] = [];
  let truncated = false;

  const toMatch = (match: RegExpExecArray): RegexMatch => ({
    index: match.index,
    value: match[0],
    groups: Array.from({ length: match.length - 1 }, (_, i) => ({
      name: names[i] ?? null,
      // Non-participating groups are undefined at runtime.
      value: match[i + 1] ?? null,
    })),
  });

  if (regex.global) {
    for (const match of text.matchAll(regex)) {
      if (matches.length === MAX_MATCHES) {
        truncated = true;
        break;
      }
      matches.push(toMatch(match));
    }
  } else {
    const match = regex.exec(text);

    if (match) {
      matches.push(toMatch(match));
    }
  }

  return {
    ok: true,
    matches,
    truncated,
    replaced: replacement === null ? null : text.replace(new RegExp(pattern, flags), replacement),
  };
}

/**
 * Names of capture groups by position (undefined for unnamed groups), found by
 * scanning the pattern: `(` opens a capturing group unless it is `(?:`, a
 * lookaround or escaped/inside a character class; `(?<name>` is named.
 */
function groupNames(pattern: string): (string | undefined)[] {
  const names: (string | undefined)[] = [];

  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];

    if (char === '\\') {
      i++;
    } else if (char === '[') {
      i = skipClass(pattern, i);
    } else if (char === '(') {
      if (pattern[i + 1] !== '?') {
        names.push(undefined);
      } else {
        const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i));

        if (named) {
          names.push(named[1]);
        }
      }
    }
  }

  return names;
}

function skipClass(source: string, start: number): number {
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === '\\') {
      i++;
    } else if (source[i] === ']') {
      return i;
    }
  }

  return source.length;
}

/** Splits text into plain and matched segments for highlighting. */
export function segmentText(text: string, matches: RegexMatch[]): { text: string; match: number | null }[] {
  const segments: { text: string; match: number | null }[] = [];
  let cursor = 0;

  matches.forEach((match, index) => {
    if (match.value === '' || match.index < cursor) {
      return;
    }
    if (match.index > cursor) {
      segments.push({ text: text.slice(cursor, match.index), match: null });
    }
    segments.push({ text: match.value, match: index });
    cursor = match.index + match.value.length;
  });

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: null });
  }

  return segments;
}
