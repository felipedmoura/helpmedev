/**
 * Converts LLM tool (function) definitions between the formats in use and points out what makes them hard for a
 * model to use. Everything is plain JSON manipulation: nothing is sent anywhere.
 */
export const toolFormats = ['anthropic', 'openai_chat', 'openai_responses', 'mcp', 'json_schema'] as const;

export type ToolFormat = (typeof toolFormats)[number];

type Json = Record<string, unknown>;

/** Provider-neutral tool: what every format carries. */
export interface NeutralTool {
  name: string;
  description: string;
  schema: Json;
  title?: string;
  strict?: boolean;
}

export type ParseResult =
  { ok: true; format: ToolFormat; tools: NeutralTool[] } | { ok: false; error: 'json' | 'shape'; message: string };

const isObject = (value: unknown): value is Json =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const asString = (value: unknown): string => (typeof value === 'string' ? value : '');

function detect(item: Json): ToolFormat | null {
  if (isObject(item.input_schema)) {
    return 'anthropic';
  }

  if (item.type === 'function' && isObject(item.function)) {
    return 'openai_chat';
  }

  if (item.type === 'function' && isObject(item.parameters)) {
    return 'openai_responses';
  }

  if (isObject(item.inputSchema)) {
    return 'mcp';
  }

  if (item.type === 'object' || isObject(item.properties)) {
    return 'json_schema';
  }

  return null;
}

function toNeutral(item: Json, format: ToolFormat, fallbackName: string): NeutralTool {
  switch (format) {
    case 'anthropic':
      return {
        name: asString(item.name),
        description: asString(item.description),
        schema: item.input_schema as Json,
        ...(item.strict === true ? { strict: true } : {}),
      };
    case 'openai_chat': {
      const fn = item.function as Json;

      return {
        name: asString(fn.name),
        description: asString(fn.description),
        schema: isObject(fn.parameters) ? fn.parameters : { type: 'object', properties: {} },
        ...(fn.strict === true ? { strict: true } : {}),
      };
    }
    case 'openai_responses':
      return {
        name: asString(item.name),
        description: asString(item.description),
        schema: item.parameters as Json,
        ...(item.strict === true ? { strict: true } : {}),
      };
    case 'mcp':
      return {
        name: asString(item.name),
        description: asString(item.description),
        schema: item.inputSchema as Json,
        ...(typeof item.title === 'string' ? { title: item.title } : {}),
      };
    case 'json_schema':
      return {
        name: asString(item.title).replace(/[^a-zA-Z0-9_-]+/gu, '_') || fallbackName,
        description: asString(item.description),
        schema: item,
      };
  }
}

/** Accepts one definition, an array, or a `{ "tools": [...] }` wrapper (MCP `tools/list`, request bodies). */
export function parseToolDefinitions(text: string, fallbackName = 'my_tool'): ParseResult {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: 'json', message: error instanceof Error ? error.message : String(error) };
  }

  const items = Array.isArray(value) ? value : isObject(value) && Array.isArray(value.tools) ? value.tools : [value];

  if (items.length === 0 || !items.every(isObject)) {
    return { ok: false, error: 'shape', message: 'Expected a tool definition object or an array of them.' };
  }

  const [first] = items;
  const format = first ? detect(first) : null;

  if (!format || !items.every((item) => detect(item) === format)) {
    return { ok: false, error: 'shape', message: 'Unrecognized or mixed tool formats.' };
  }

  return {
    ok: true,
    format,
    tools: items.map((item, index) =>
      toNeutral(item, format, index === 0 ? fallbackName : `${fallbackName}_${index + 1}`),
    ),
  };
}

function render(tool: NeutralTool, format: ToolFormat): Json {
  const strict = tool.strict ? { strict: true } : {};

  switch (format) {
    case 'anthropic':
      return { name: tool.name, description: tool.description, input_schema: tool.schema, ...strict };
    case 'openai_chat':
      return {
        type: 'function',
        function: { name: tool.name, description: tool.description, parameters: tool.schema, ...strict },
      };
    case 'openai_responses':
      return { type: 'function', name: tool.name, description: tool.description, parameters: tool.schema, ...strict };
    case 'mcp':
      return {
        name: tool.name,
        ...(tool.title ? { title: tool.title } : {}),
        description: tool.description,
        inputSchema: tool.schema,
      };
    case 'json_schema':
      return { title: tool.name, description: tool.description, ...tool.schema };
  }
}

export function renderTools(tools: readonly NeutralTool[], format: ToolFormat): string {
  const rendered = tools.map((tool) => render(tool, format));

  return JSON.stringify(rendered.length === 1 ? rendered[0] : rendered, null, 2);
}

export type LintCode =
  | 'invalid_name'
  | 'duplicate_name'
  | 'missing_description'
  | 'short_description'
  | 'root_not_object'
  | 'property_without_description'
  | 'open_object'
  | 'optional_in_strict';

export interface Lint {
  level: 'error' | 'warning' | 'info';
  code: LintCode;
  tool: string;
  /** JSONPath-like location inside the schema ("$" is the root). */
  path: string;
}

/** Tool names both Anthropic and OpenAI accept. */
export const TOOL_NAME = /^[a-zA-Z0-9_-]{1,64}$/u;

export function lintTools(tools: readonly NeutralTool[]): Lint[] {
  const lints: Lint[] = [];
  const seen = new Set<string>();

  for (const tool of tools) {
    const add = (level: Lint['level'], code: LintCode, path = '$') =>
      lints.push({ level, code, tool: tool.name || '?', path });

    if (!TOOL_NAME.test(tool.name)) {
      add('error', 'invalid_name');
    }

    if (seen.has(tool.name)) {
      add('error', 'duplicate_name');
    }

    seen.add(tool.name);

    if (!tool.description.trim()) {
      add('error', 'missing_description');
    } else if (tool.description.trim().length < 40) {
      add('warning', 'short_description');
    }

    if (tool.schema.type !== 'object') {
      add('error', 'root_not_object');
    }

    walk(tool.schema, '$', (schema, path) => {
      const properties = isObject(schema.properties) ? schema.properties : null;

      if (schema.type === 'object' || properties) {
        if (schema.additionalProperties !== false) {
          add('info', 'open_object', path);
        }

        const required = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : []);

        if (properties && Object.keys(properties).some((key) => !required.has(key))) {
          add('info', 'optional_in_strict', path);
        }

        for (const [key, child] of Object.entries(properties ?? {})) {
          if (isObject(child) && !asString(child.description).trim() && !isObject(child.properties)) {
            add('warning', 'property_without_description', `${path}.${key}`);
          }
        }
      }
    });
  }

  return lints;
}

function walk(schema: Json, path: string, visit: (schema: Json, path: string) => void): void {
  visit(schema, path);

  if (isObject(schema.properties)) {
    for (const [key, child] of Object.entries(schema.properties)) {
      if (isObject(child)) {
        walk(child, `${path}.${key}`, visit);
      }
    }
  }

  if (isObject(schema.items)) {
    walk(schema.items, `${path}[]`, visit);
  }
}
