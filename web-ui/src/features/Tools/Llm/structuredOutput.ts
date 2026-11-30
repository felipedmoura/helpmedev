import { validateJson, type SchemaError } from '_features/Tools/Developer/schema';

import { parseToolDefinitions } from './toolDefinition';

/**
 * Checks a model's answer against the JSON Schema it was asked to follow. Models often wrap JSON in prose or code
 * fences; the extraction says where the JSON was found so the fix (prompt, structured outputs, parser) is clear.
 */
export type JsonSource = 'raw' | 'fence' | 'embedded';

export type Extraction = { ok: true; json: string; source: JsonSource } | { ok: false };

export function extractJson(output: string): Extraction {
  const trimmed = output.trim();

  if (parses(trimmed)) {
    return { ok: true, json: trimmed, source: 'raw' };
  }

  const fence = /```(?:json|JSON)?\s*\n([\s\S]*?)\n?```/u.exec(output);

  if (fence?.[1] && parses(fence[1].trim())) {
    return { ok: true, json: fence[1].trim(), source: 'fence' };
  }

  const embedded = firstBalanced(output);

  return embedded && parses(embedded) ? { ok: true, json: embedded, source: 'embedded' } : { ok: false };
}

function parses(text: string): boolean {
  if (!/^[[{]/u.test(text)) {
    return false;
  }

  try {
    JSON.parse(text);

    return true;
  } catch {
    return false;
  }
}

/** The first `{…}` or `[…]` whose brackets balance, ignoring brackets inside strings. */
function firstBalanced(text: string): string | null {
  for (let start = 0; start < text.length; start++) {
    if (text[start] !== '{' && text[start] !== '[') {
      continue;
    }

    let depth = 0;
    let inString = false;

    for (let index = start; index < text.length; index++) {
      const char = text[index];

      if (inString) {
        if (char === '\\') {
          index++;
        } else if (char === '"') {
          inString = false;
        }
      } else if (char === '"') {
        inString = true;
      } else if (char === '{' || char === '[') {
        depth++;
      } else if (char === '}' || char === ']') {
        depth--;

        if (depth === 0) {
          const candidate = text.slice(start, index + 1);

          if (parses(candidate)) {
            return candidate;
          }

          break;
        }
      }
    }
  }

  return null;
}

/**
 * The schema to validate against. Accepts a bare JSON Schema, a tool definition (any format the converter knows)
 * or a structured-output wrapper (`{ json_schema: { schema } }`, `{ format: { schema } }`, `{ schema }`).
 */
export function resolveSchema(
  text: string,
): { ok: true; schema: Record<string, unknown> } | { ok: false; message: string } {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }

  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, message: 'A schema must be a JSON object.' };
  }

  const record = value as Record<string, unknown>;
  const nested = [record.json_schema, record.format, record].find(
    (candidate): candidate is Record<string, unknown> =>
      candidate !== null &&
      typeof candidate === 'object' &&
      typeof (candidate as Record<string, unknown>).schema === 'object',
  );

  if (nested) {
    return { ok: true, schema: nested.schema as Record<string, unknown> };
  }

  const tool = parseToolDefinitions(text);

  if (tool.ok && tool.format !== 'json_schema' && tool.tools[0]) {
    return { ok: true, schema: tool.tools[0].schema };
  }

  return { ok: true, schema: record };
}

export type CheckResult =
  | { ok: true; source: JsonSource; valid: boolean; errors: SchemaError[]; json: string }
  | { ok: false; which: 'schema' | 'output'; message: string };

export function checkStructuredOutput(schemaText: string, output: string): CheckResult {
  const schema = resolveSchema(schemaText);

  if (!schema.ok) {
    return { ok: false, which: 'schema', message: schema.message };
  }

  const extracted = extractJson(output);

  if (!extracted.ok) {
    return { ok: false, which: 'output', message: 'No JSON object or array was found in the output.' };
  }

  const result = validateJson(JSON.stringify(schema.schema), extracted.json);

  if (!result.ok) {
    return { ok: false, which: result.which === 'schema' ? 'schema' : 'output', message: result.message };
  }

  return { ok: true, source: extracted.source, valid: result.valid, errors: result.errors, json: extracted.json };
}
