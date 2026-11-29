export type Dialect = 'npm' | 'composer';

export interface Version {
  major: number;
  minor: number;
  patch: number;
  prerelease: (string | number)[];
}

interface Bound {
  version: Version;
  inclusive: boolean;
}

/** One comparator set: every bound must hold. `pre` lists the release tuples that may match prereleases. */
interface Interval {
  min?: Bound;
  max?: Bound;
  pre: string[];
}

export type RangeResult = { ok: true; sets: Interval[] } | { ok: false; error: string };

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseVersion(text: string): Version | null {
  const match = VERSION.exec(text.trim());

  if (!match) {
    return null;
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part)) : [],
  };
}

export function formatVersion(version: Version): string {
  return `${String(version.major)}.${String(version.minor)}.${String(version.patch)}${version.prerelease.length ? `-${version.prerelease.join('.')}` : ''}`;
}

const tuple = (version: Version): string =>
  `${String(version.major)}.${String(version.minor)}.${String(version.patch)}`;

/** SemVer 2.0 precedence (build metadata is ignored). */
export function compare(a: Version, b: Version): number {
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (a[key] !== b[key]) {
      return a[key] - b[key];
    }
  }

  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return b.prerelease.length - a.prerelease.length;
  }

  for (let index = 0; index < Math.max(a.prerelease.length, b.prerelease.length); index += 1) {
    const x = a.prerelease[index];
    const y = b.prerelease[index];

    if (x === undefined || y === undefined) {
      return x === undefined ? -1 : 1;
    }
    if (x !== y) {
      if (typeof x === 'number' && typeof y === 'number') {
        return x - y;
      }
      if (typeof x === 'number' || typeof y === 'number') {
        return typeof x === 'number' ? -1 : 1;
      }

      return x < y ? -1 : 1;
    }
  }

  return 0;
}

interface Partial {
  major?: number;
  minor?: number;
  patch?: number;
  prerelease: (string | number)[];
}

const PARTIAL = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

function parsePartial(text: string): Partial | null {
  const match = PARTIAL.exec(text);

  if (!match) {
    return null;
  }

  const num = (part: string | undefined) => (part === undefined || /^[xX*]$/.test(part) ? undefined : Number(part));
  const major = num(match[1]);
  const minor = major === undefined ? undefined : num(match[2]);
  const patch = minor === undefined ? undefined : num(match[3]);

  return {
    major,
    minor,
    patch,
    prerelease:
      patch !== undefined && match[4]
        ? match[4].split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part))
        : [],
  };
}

const v = (major: number, minor = 0, patch = 0, prerelease: (string | number)[] = []): Version => ({
  major,
  minor,
  patch,
  prerelease,
});
/** The lowest possible version, used as "next version" so `<2.0.0` excludes `2.0.0-alpha` as npm does. */
const lowest = (major: number, minor = 0, patch = 0): Version => v(major, minor, patch, [0]);

function floor(p: Partial): Version {
  return v(p.major ?? 0, p.minor ?? 0, p.patch ?? 0, p.prerelease);
}

/** Exclusive upper bound of a partial version: 1 → 2.0.0, 1.2 → 1.3.0, 1.2.3 → none (exact). */
function ceiling(p: Partial): Version | undefined {
  if (p.major === undefined) {
    return undefined;
  }
  if (p.minor === undefined) {
    return lowest(p.major + 1);
  }
  if (p.patch === undefined) {
    return lowest(p.major, p.minor + 1);
  }

  return undefined;
}

function comparator(token: string, dialect: Dialect): Interval | string {
  const match = /^(\^|~>|~|>=|<=|>|<|=)?\s*(.+)$/.exec(token);
  const operator = match?.[1] ?? '';
  const p = parsePartial(match?.[2] ?? '');

  if (!p) {
    return token;
  }

  const pre = p.prerelease.length > 0 ? [tuple(floor(p))] : [];
  const base = floor(p);
  const upper = ceiling(p);

  switch (operator) {
    case '^': {
      const { major = 0, minor, patch } = p;
      const max =
        major > 0 || minor === undefined
          ? lowest(major + 1)
          : minor > 0 || patch === undefined
            ? lowest(0, minor + 1)
            : lowest(0, 0, patch + 1);

      return { min: { version: base, inclusive: true }, max: { version: max, inclusive: false }, pre };
    }
    case '~':
    case '~>': {
      // Composer's "~1.2" allows anything below 2.0; npm's allows below 1.3.
      const loose = dialect === 'composer' && p.patch === undefined && p.minor !== undefined;
      const max = p.minor === undefined || loose ? lowest((p.major ?? 0) + 1) : lowest(p.major ?? 0, p.minor + 1);

      return { min: { version: base, inclusive: true }, max: { version: max, inclusive: false }, pre };
    }
    case '>':
      return upper
        ? { min: { version: upper, inclusive: true }, pre }
        : { min: { version: base, inclusive: false }, pre };
    case '>=':
      return { min: { version: base, inclusive: true }, pre };
    case '<':
      return { max: { version: p.major === undefined ? lowest(0) : base, inclusive: false }, pre };
    case '<=':
      return upper
        ? { max: { version: upper, inclusive: false }, pre }
        : { max: { version: base, inclusive: true }, pre };
    default:
      if (p.major === undefined) {
        return { pre };
      }

      return upper
        ? { min: { version: base, inclusive: true }, max: { version: upper, inclusive: false }, pre }
        : { min: { version: base, inclusive: true }, max: { version: base, inclusive: true }, pre };
  }
}

function intersect(a: Interval, b: Interval): Interval {
  const min = !a.min ? b.min : !b.min ? a.min : compare(a.min.version, b.min.version) >= 0 ? a.min : b.min;
  const max = !a.max ? b.max : !b.max ? a.max : compare(a.max.version, b.max.version) <= 0 ? a.max : b.max;

  return { min, max, pre: [...a.pre, ...b.pre] };
}

export function parseRange(range: string, dialect: Dialect): RangeResult {
  const text = range.trim().replace(/@(dev|alpha|beta|RC|stable)\b/gi, '');
  const sets: Interval[] = [];

  for (const alternative of text.split(/\s*\|\|?\s*/)) {
    if (/\bdev-|-dev\b/.test(alternative)) {
      return { ok: false, error: alternative };
    }

    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(alternative.trim());
    const tokens = hyphen
      ? [`>=${hyphen[1] ?? ''}`, `<=${hyphen[2] ?? ''}`]
      : alternative
          .replace(/(\^|~>|~|>=|<=|>|<|=)\s+/g, '$1')
          .split(dialect === 'composer' ? /\s*,\s*|\s+/ : /\s+/)
          .filter(Boolean);
    let interval: Interval = { pre: [] };

    for (const token of tokens.length ? tokens : ['*']) {
      const parsed = comparator(token, dialect);

      if (typeof parsed === 'string') {
        return { ok: false, error: parsed };
      }
      interval = intersect(interval, parsed);
    }

    sets.push(interval);
  }

  return { ok: true, sets };
}

function within(version: Version, interval: Interval): boolean {
  const { min, max } = interval;
  const aboveMin = !min || (min.inclusive ? compare(version, min.version) >= 0 : compare(version, min.version) > 0);
  const belowMax = !max || (max.inclusive ? compare(version, max.version) <= 0 : compare(version, max.version) < 0);

  return aboveMin && belowMax;
}

export function satisfies(version: Version, sets: readonly Interval[], includePrerelease = false): boolean {
  return sets.some(
    (interval) =>
      within(version, interval) &&
      // Prereleases only match a set that names a prerelease of the same release (npm semantics, Composer stability).
      (version.prerelease.length === 0 || includePrerelease || interval.pre.includes(tuple(version))),
  );
}

/** Human-readable form of the parsed range, e.g. ">=1.2.3 <2.0.0 || >=3.0.0". */
export function describeRange(sets: readonly Interval[]): string {
  const clean = (version: Version) =>
    formatVersion(
      version.prerelease.length === 1 && version.prerelease[0] === 0
        ? v(version.major, version.minor, version.patch)
        : version,
    );

  return sets
    .map((interval) => {
      const parts = [
        interval.min && `${interval.min.inclusive ? '>=' : '>'}${clean(interval.min.version)}`,
        interval.max && `${interval.max.inclusive ? '<=' : '<'}${clean(interval.max.version)}`,
      ].filter(Boolean);

      return parts.length ? parts.join(' ') : '*';
    })
    .join(' || ');
}

export interface Analysis {
  range: string;
  matching: string[];
  failing: string[];
  invalid: string[];
  highest?: string;
}

export function analyze(
  range: string,
  versions: readonly string[],
  dialect: Dialect,
  includePrerelease = false,
): Analysis | { error: string } {
  const parsed = parseRange(range, dialect);

  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const result: Analysis = { range: describeRange(parsed.sets), matching: [], failing: [], invalid: [] };
  let best: Version | undefined;

  for (const raw of versions.map((line) => line.trim()).filter(Boolean)) {
    const version = parseVersion(raw);

    if (!version) {
      result.invalid.push(raw);
    } else if (satisfies(version, parsed.sets, includePrerelease)) {
      result.matching.push(raw);
      best = !best || compare(version, best) > 0 ? version : best;
    } else {
      result.failing.push(raw);
    }
  }

  return best ? { ...result, highest: formatVersion(best) } : result;
}
