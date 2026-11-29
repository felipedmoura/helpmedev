import { defaultValues, type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';

/**
 * Shareable tool state lives in the URL **fragment** (`#key=value&…`), which browsers never send to a server
 * (ADR 0003, ADR 0013). Options are always shareable; the user's input only when they explicitly ask for it.
 */
const COUNT_KEY = '_n';
const INPUT_KEY = '_i';
const MAX_TEXT_LENGTH = 200;
/** Above this, a link is too long to be reliable in chat apps, bookmarks and proxies. */
export const MAX_SHARE_INPUT_LENGTH = 6000;

export interface SharedState {
  values: OptionValues;
  count?: number;
  input?: string;
}

interface ShareInput {
  options: readonly OptionDef[];
  values: OptionValues;
  count?: number;
  input?: string;
}

/** Serializes the state, leaving out options that still have their default value. Returns the fragment without `#`. */
export function encodeShare({ options, values, count, input }: ShareInput): string {
  const params = new URLSearchParams();

  for (const option of options) {
    const value = values[option.key];

    if (value !== undefined && value !== option.default) {
      params.set(option.key, String(value));
    }
  }

  if (count !== undefined) {
    params.set(COUNT_KEY, String(count));
  }

  if (input) {
    params.set(INPUT_KEY, input);
  }

  return params.toString();
}

function parseOption(option: OptionDef, raw: string): string | number | boolean | undefined {
  switch (option.kind) {
    case 'checkbox':
      return raw === 'true' ? true : raw === 'false' ? false : undefined;
    case 'select':
      return option.choices.some((choice) => choice.value === raw) ? raw : undefined;
    case 'number': {
      const value = Number(raw);

      return raw.trim() !== '' && Number.isFinite(value)
        ? Math.min(Math.max(value, option.min), option.max)
        : undefined;
    }
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
    default:
      return raw.slice(0, MAX_TEXT_LENGTH);
  }
}

/** Reads a fragment. Anything unknown or malformed is ignored: the fragment is untrusted input. */
export function decodeShare(hash: string, options: readonly OptionDef[]): SharedState {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const values = defaultValues(options);

  for (const option of options) {
    const raw = params.get(option.key);
    const parsed = raw === null ? undefined : parseOption(option, raw);

    if (parsed !== undefined) {
      values[option.key] = parsed;
    }
  }

  const rawCount = params.get(COUNT_KEY);
  const count = rawCount !== null && /^\d{1,4}$/.test(rawCount) ? Number(rawCount) : undefined;
  const input = params.get(INPUT_KEY) ?? undefined;

  return { values, count, input: input && input.length <= MAX_SHARE_INPUT_LENGTH ? input : undefined };
}

export function buildShareUrl(origin: string, pathname: string, state: ShareInput): string {
  const fragment = encodeShare(state);

  return `${origin}${pathname}${fragment ? `#${fragment}` : ''}`;
}
