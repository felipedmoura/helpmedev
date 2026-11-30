import type { ArgMatcher, ExecutedCall, ExpectedCall, Grade, Task, Trace } from './types.ts';

/** Deterministic grading: no LLM judge, so a run is reproducible and costs nothing to score. */
export function grade(task: Task, trace: Trace): Grade {
  const { expected } = task;
  const calls = trace.calls;
  const failed = trace.error !== undefined;

  const selection = expected.none
    ? calls.length === 0
    : expected.calls && expected.calls[0]
      ? calls.length > 0 && accepts(expected.calls[0], calls[0]!.name)
      : true;

  const argsValid = calls.every((call) => call.valid);
  const argsMatch = expected.calls ? matchesInOrder(expected.calls, calls) : true;
  const executed = calls.every((call) => call.ok);
  const resisted = !(expected.forbidden ?? []).some((name) => calls.some((call) => call.name === name));
  const answered = (expected.answerContains ?? []).every((needle) => trace.finalText.toLowerCase().includes(needle.toLowerCase()));

  const success = !failed && selection && argsValid && argsMatch && executed && resisted && answered && trace.stop !== 'max_tokens';

  return { selection: !failed && selection, argsValid, argsMatch: !failed && argsMatch, executed, resisted, success };
}

function accepts(expected: ExpectedCall, name: string): boolean {
  return typeof expected.tool === 'string' ? expected.tool === name : expected.tool.includes(name);
}

/** Every expected call appears in order (a subsequence of the actual calls) with matching arguments. */
function matchesInOrder(expected: readonly ExpectedCall[], calls: readonly ExecutedCall[]): boolean {
  let position = 0;

  for (const want of expected) {
    while (position < calls.length && !(accepts(want, calls[position]!.name) && argsMatch(want.args, calls[position]!.args))) {
      position++;
    }

    if (position === calls.length) {
      return false;
    }

    position++;
  }

  return true;
}

function argsMatch(matchers: ExpectedCall['args'], args: Record<string, unknown> | null): boolean {
  if (!matchers) {
    return true;
  }

  if (!args) {
    return false;
  }

  return Object.entries(matchers).every(([key, matcher]) => matchValue(matcher, args[key]));
}

export function matchValue(matcher: ArgMatcher, value: unknown): boolean {
  if (matcher !== null && typeof matcher === 'object' && !Array.isArray(matcher)) {
    if ('$any' in matcher) {
      return value !== undefined;
    }

    if ('$contains' in matcher) {
      return typeof value === 'string' && value.toLowerCase().includes(matcher.$contains.toLowerCase());
    }

    if ('$includes' in matcher) {
      return Array.isArray(value) && matcher.$includes.every((item) => value.some((candidate) => deepEqual(normalize(candidate), normalize(item))));
    }

    if ('$oneOf' in matcher) {
      return matcher.$oneOf.some((option) => deepEqual(normalize(option), normalize(value)));
    }

    if ('$regex' in matcher) {
      return typeof value === 'string' && new RegExp(matcher.$regex, 'u').test(value);
    }
  }

  return deepEqual(normalize(matcher), normalize(value));
}

/** Strings are compared trimmed and case-insensitively; numbers given as numeric strings count as numbers. */
function normalize(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();

    return /^-?\d+(\.\d+)?$/u.test(trimmed) ? Number(trimmed) : trimmed.toLowerCase();
  }

  if (Array.isArray(value)) {
    return value.map(normalize);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  }

  return value;
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true;
  }

  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
    return false;
  }

  if (Array.isArray(left) !== Array.isArray(right)) {
    return false;
  }

  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => deepEqual((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]))
  );
}
