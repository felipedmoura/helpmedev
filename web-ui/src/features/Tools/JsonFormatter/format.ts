export type JsonIndent = '2' | '4' | 'tab';

export interface FormatOptions {
  indent: JsonIndent;
  sortKeys: boolean;
  minify: boolean;
}

export type FormatResult = { ok: true; output: string } | { ok: false; line?: number; column?: number };

type JsonValue = unknown;

/**
 * Reformats JSON without changing its data. Numbers keep their exact source text
 * when the runtime supports JSON.rawJSON, so 12345678901234567890 or 1.10 are
 * not rounded or normalized.
 */
export function formatJson(input: string, options: FormatOptions): FormatResult {
  let value: JsonValue;

  try {
    value = JSON.parse(input, preserveNumbers);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { ok: false, ...locateError(input, error.message) };
    }
    throw error;
  }

  if (options.sortKeys) {
    value = sortKeysDeep(value);
  }

  const space = options.minify ? undefined : options.indent === 'tab' ? '\t' : Number(options.indent);

  return { ok: true, output: JSON.stringify(value, null, space) };
}

function preserveNumbers(_key: string, value: JsonValue, context?: { source?: string }): JsonValue {
  if (typeof value === 'number' && context?.source !== undefined && JSON.rawJSON) {
    return JSON.rawJSON(context.source);
  }

  return value;
}

function sortKeysDeep(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value === null || typeof value !== 'object' || JSON.isRawJSON?.(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => [key, sortKeysDeep(item)]),
  );
}

/** Extracts a 1-based line/column from engine-specific SyntaxError messages. */
export function locateError(input: string, message: string): { line?: number; column?: number } {
  const lineColumn = /line (\d+) column (\d+)/i.exec(message);

  if (lineColumn) {
    return { line: Number(lineColumn[1]), column: Number(lineColumn[2]) };
  }

  const position = /position (\d+)/i.exec(message);

  if (!position) {
    return {};
  }

  const before = input.slice(0, Number(position[1]));
  const lines = before.split('\n');

  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}
