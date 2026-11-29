import { decodeLayers } from '_features/Tools/Developer/decode';
import { csvToJson, jsonToCsv, jsonToYaml, yamlToJson, type ConvertResult } from '_features/Tools/Developer/convert';
import { diffLines, toUnifiedDiff } from '_features/Tools/Developer/diff';
import { escapeFormats, escapeText, type EscapeFormat } from '_features/Tools/Developer/escape';
import {
  convertIdentifiers,
  identifierStyles,
  slugify,
  type IdentifierStyle,
} from '_features/Tools/Developer/identifiers';
import { formatSql, sqlDialects, type SqlDialect } from '_features/Tools/Developer/markup';
import { jsonToTypes, type TypeTarget } from '_features/Tools/Developer/types';
import { formatJson, type JsonIndent } from '_features/Tools/JsonFormatter/format';

import { AgentToolError, AgentToolGroup, defineAgentTool, type AgentTool } from '../contract';
import { anyOut, choice, flag, input, integer, output, short, stringOut, text } from '../schema';

const local = { group: AgentToolGroup.Data, runtime: 'local' } as const;
const pure = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

const unwrap = (result: ConvertResult, what: string): string => {
  if (!result.ok) {
    throw new AgentToolError(
      `The input is not valid ${what}: ${result.error}`,
      `Fix the ${what} syntax at the reported position and call again.`,
    );
  }

  return result.output;
};

const jsonFormat = defineAgentTool<
  { json: string; indent: JsonIndent; sort_keys: boolean; minify: boolean },
  { output: string }
>({
  ...local,
  name: 'json_format',
  title: 'Format or validate JSON',
  description:
    'Pretty-prints, minifies or sorts the keys of a JSON document without changing its data (large numbers keep their exact digits). Use it to validate JSON: invalid input fails with the line and column of the first error.',
  webToolId: 'json-formatter',
  inputSchema: input(
    {
      json: text('The JSON document.'),
      indent: choice(['2', '4', 'tab'] as const, 'Indentation when not minifying.', '2'),
      sort_keys: flag('Sort object keys alphabetically, recursively.'),
      minify: flag('Remove all insignificant whitespace.'),
    },
    ['json'],
  ),
  outputSchema: output({ output: stringOut('The reformatted JSON.') }),
  annotations: pure,
  examples: [{ summary: 'Sort keys and indent with 2 spaces', input: { json: '{"b":1,"a":[1,2]}', sort_keys: true } }],
  run: ({ json, indent, sort_keys, minify }) => {
    const result = formatJson(json, { indent, sortKeys: sort_keys, minify });

    if (!result.ok) {
      const where = result.line ? ` at line ${String(result.line)}, column ${String(result.column ?? 1)}` : '';

      throw new AgentToolError(
        `Invalid JSON${where}.`,
        'Fix the syntax at that position (often a trailing comma or a missing quote) and call again.',
        {
          details: [{ path: '/json', message: `syntax error${where}` }],
        },
      );
    }

    return { output: result.output };
  },
});

const formats = ['json', 'yaml', 'csv'] as const;
type DataFormat = (typeof formats)[number];

const dataConvert = defineAgentTool<
  { input: string; from: DataFormat; to: DataFormat; delimiter: string; header: boolean },
  { output: string }
>({
  ...local,
  name: 'data_convert',
  title: 'Convert between JSON, YAML and CSV',
  description:
    'Converts a document between JSON, YAML and CSV. CSV to JSON produces an array of objects when header is true (first row = keys) or an array of arrays otherwise; JSON to CSV expects an array of objects or arrays. YAML anchors are resolved.',
  webToolId: 'yaml-json',
  inputSchema: input(
    {
      input: text('The source document.'),
      from: choice(formats, 'Format of input.'),
      to: choice(formats, 'Format of the output.'),
      delimiter: short('CSV delimiter (one character).', { default: ',', minLength: 1, maxLength: 1 }),
      header: flag('CSV only: the first row holds the column names.', true),
    },
    ['input', 'from', 'to'],
  ),
  outputSchema: output({ output: stringOut('The converted document.') }),
  annotations: pure,
  examples: [{ summary: 'YAML to JSON', input: { input: 'name: api\nports: [80, 443]', from: 'yaml', to: 'json' } }],
  run: ({ input: source, from, to, delimiter, header }) => {
    if (from === to) {
      throw new AgentToolError(
        'from and to are the same format.',
        'Choose a different target format, or use json_format to reformat JSON.',
      );
    }

    const json =
      from === 'json'
        ? source
        : from === 'yaml'
          ? unwrap(yamlToJson(source), 'YAML')
          : unwrap(csvToJson(source, delimiter, header), 'CSV');

    if (to === 'json') {
      return { output: json };
    }

    return {
      output: to === 'yaml' ? unwrap(jsonToYaml(json), 'JSON') : unwrap(jsonToCsv(json, delimiter), 'JSON for CSV'),
    };
  },
});

const typeTargets = ['typescript', 'zod', 'go', 'php', 'python'] as const satisfies readonly TypeTarget[];

const jsonToTypesTool = defineAgentTool<{ json: string; target: TypeTarget; root_name: string }, { output: string }>({
  ...local,
  name: 'json_to_types',
  title: 'Generate types from a JSON sample',
  description:
    'Infers type declarations from a sample JSON value: TypeScript interfaces, a Zod schema, Go structs with json tags, PHP readonly classes or Python dataclasses. Optional fields are inferred from arrays of objects. Use a representative sample; types are guesses from data, not from a schema.',
  webToolId: 'json-to-types',
  inputSchema: input(
    {
      json: text('A sample JSON value.'),
      target: choice(typeTargets, 'Language of the generated types.', 'typescript'),
      root_name: short('Name of the root type.', {
        default: 'Root',
        pattern: '^[A-Za-z][A-Za-z0-9_]*$',
        maxLength: 64,
      }),
    },
    ['json'],
  ),
  outputSchema: output({ output: stringOut('Source code of the declarations.') }),
  annotations: pure,
  examples: [{ summary: 'TypeScript for an API payload', input: { json: '{"id":1,"tags":["a"]}', root_name: 'Post' } }],
  run: ({ json, target, root_name }) => {
    const result = jsonToTypes(json, target, root_name);

    if (!result.ok) {
      throw new AgentToolError(
        `Cannot infer types: ${result.error}`,
        'Pass valid JSON (use json_format to locate syntax errors).',
      );
    }

    return { output: result.output };
  },
});

const sqlFormat = defineAgentTool<{ sql: string; dialect: SqlDialect; uppercase: boolean }, { output: string }>({
  ...local,
  name: 'sql_format',
  title: 'Format SQL',
  description:
    'Formats SQL statements for a dialect, optionally upper-casing keywords. Does not execute or validate the query against a database.',
  webToolId: 'sql-formatter',
  inputSchema: input(
    {
      sql: text('One or more SQL statements.'),
      dialect: choice(sqlDialects, 'SQL dialect.', 'sql'),
      uppercase: flag('Upper-case keywords.', true),
    },
    ['sql'],
  ),
  outputSchema: output({ output: stringOut('The formatted SQL.') }),
  annotations: pure,
  examples: [
    { summary: 'PostgreSQL query', input: { sql: 'select id,name from users where id=1', dialect: 'postgresql' } },
  ],
  run: ({ sql, dialect, uppercase }) => {
    const result = formatSql(sql, dialect, uppercase);

    if (!result.ok) {
      throw new AgentToolError(`Cannot format the SQL: ${result.error}`, 'Check the dialect and the statement syntax.');
    }

    return { output: result.output };
  },
});

const escapeTool = defineAgentTool<
  { text: string; format: EscapeFormat; direction: 'escape' | 'unescape' },
  { output: string }
>({
  ...local,
  name: 'escape_text',
  title: 'Escape or unescape text',
  description:
    'Escapes or unescapes text for a target context: html (entities), javascript or json string literals, unicode (\\uXXXX), regex, sql string literal, csv field or POSIX shell argument.',
  webToolId: 'escape-text',
  inputSchema: input(
    {
      text: text('The text to transform.'),
      format: choice(escapeFormats, 'Target context.'),
      direction: choice(['escape', 'unescape'] as const, 'Escape for the context, or reverse it.', 'escape'),
    },
    ['text', 'format'],
  ),
  outputSchema: output({ output: stringOut('The transformed text.') }),
  annotations: pure,
  examples: [{ summary: 'Shell-quote an argument', input: { text: "it's here", format: 'shell' } }],
  run: ({ text: value, format, direction }) => {
    const result = escapeText(value, format, direction);

    if (!result.ok) {
      throw new AgentToolError(
        `Cannot ${direction} the text: ${result.error}`,
        'Check that the input really is escaped for that format.',
      );
    }

    return { output: result.output };
  },
});

const decodeTool = defineAgentTool<
  { text: string },
  { layers: { kind: string; output: string }[]; final: string; binary: boolean }
>({
  ...local,
  name: 'decode_layers',
  title: 'Decode layered encodings',
  description:
    'Peels nested encodings automatically: URL encoding, Base64/Base64URL, hex, gzip/zlib, JWT and JSON strings, up to 8 layers. Use it on opaque tokens, cookies or payloads to see what is inside. Reports each layer and the final text; binary output is shown as hex.',
  webToolId: 'decode-anything',
  inputSchema: input({ text: text('The encoded value.') }, ['text']),
  outputSchema: output({
    layers: anyOut('Each decoding step: { kind, output }.'),
    final: stringOut('The innermost text.'),
    binary: { type: 'boolean', description: 'The last layer is binary data (shown as hex).' },
  }),
  annotations: pure,
  examples: [{ summary: 'Base64 of JSON', input: { text: 'eyJ1c2VyIjoiYW5hIn0=' } }],
  run: async ({ text: value }) => {
    const decoded = await decodeLayers(value);

    return { layers: decoded.layers, final: decoded.final, binary: decoded.binary };
  },
});

const diffTool = defineAgentTool<
  { original: string; changed: string; ignore_whitespace: boolean; ignore_case: boolean; context: number },
  { added: number; removed: number; identical: boolean; unified_diff: string }
>({
  ...local,
  name: 'text_diff',
  title: 'Compare two texts',
  description:
    'Line-by-line diff of two texts, returned as a unified diff (patch format) with the number of added and removed lines.',
  webToolId: 'text-diff',
  inputSchema: input(
    {
      original: { type: 'string', description: 'The original text.', maxLength: 200_000 },
      changed: { type: 'string', description: 'The changed text.', maxLength: 200_000 },
      ignore_whitespace: flag('Ignore leading, trailing and repeated whitespace.'),
      ignore_case: flag('Ignore letter case.'),
      context: integer('Unchanged lines kept around each change.', 0, 20, 3),
    },
    ['original', 'changed'],
  ),
  outputSchema: output({
    added: { type: 'integer', description: 'Added lines.' },
    removed: { type: 'integer', description: 'Removed lines.' },
    identical: { type: 'boolean', description: 'No differences.' },
    unified_diff: stringOut('The diff in unified format (empty when identical).'),
  }),
  annotations: pure,
  examples: [{ summary: 'Two config versions', input: { original: 'a=1\nb=2', changed: 'a=1\nb=3' } }],
  run: ({ original, changed, ignore_whitespace, ignore_case, context }) => {
    const result = diffLines(original, changed, { ignoreWhitespace: ignore_whitespace, ignoreCase: ignore_case });

    if (!result.ok) {
      throw new AgentToolError('The texts are too large to compare.', 'Compare smaller sections of the texts.');
    }

    const identical = result.added === 0 && result.removed === 0;

    return {
      added: result.added,
      removed: result.removed,
      identical,
      unified_diff: identical ? '' : toUnifiedDiff(result.lines, context),
    };
  },
});

const caseStyles = [...identifierStyles, 'slug'] as const;

const caseTool = defineAgentTool<{ text: string; style: IdentifierStyle | 'slug' }, { output: string }>({
  ...local,
  name: 'text_case',
  title: 'Convert identifier case or slugify',
  description:
    'Converts each line of text to an identifier style (camel, pascal, snake, constant, kebab, dot, title, flat…) or to a URL slug (accents removed). Word boundaries are detected from spaces, punctuation and camelCase.',
  webToolId: 'identifier-case',
  inputSchema: input(
    { text: text('One or more lines.', { maxLength: 100_000 }), style: choice(caseStyles, 'Target style.') },
    ['text', 'style'],
  ),
  outputSchema: output({ output: stringOut('The converted lines.') }),
  annotations: pure,
  examples: [{ summary: 'Column name to camelCase', input: { text: 'created_at', style: 'camel' } }],
  run: ({ text: value, style }) => ({
    output:
      style === 'slug'
        ? value
            .split('\n')
            .map((line) => slugify(line))
            .join('\n')
        : convertIdentifiers(value, style),
  }),
});

export const dataTools: readonly AgentTool[] = [
  jsonFormat,
  dataConvert,
  jsonToTypesTool,
  sqlFormat,
  escapeTool,
  decodeTool,
  diffTool,
  caseTool,
];
