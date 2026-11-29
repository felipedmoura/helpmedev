export type TypeTarget = 'typescript' | 'zod' | 'go' | 'php' | 'python';

type Shape =
  | { kind: 'string' | 'integer' | 'number' | 'boolean' | 'null' | 'unknown' }
  | { kind: 'array'; item: Shape }
  | { kind: 'object'; fields: Field[] };

interface Field {
  name: string;
  shape: Shape;
  optional: boolean;
}

interface Named {
  name: string;
  fields: Field[];
}

export type TypesResult = { ok: true; output: string } | { ok: false; error: string };

/* ------------------------------------------------------------------ inference */

function infer(value: unknown): Shape {
  if (value === null) {
    return { kind: 'null' };
  }
  if (Array.isArray(value)) {
    return {
      kind: 'array',
      item: value.length === 0 ? { kind: 'unknown' } : value.map(infer).reduce(mergeShapes),
    };
  }
  switch (typeof value) {
    case 'string':
      return { kind: 'string' };
    case 'boolean':
      return { kind: 'boolean' };
    case 'number':
      return { kind: Number.isInteger(value) ? 'integer' : 'number' };
    case 'object':
      return {
        kind: 'object',
        fields: Object.entries(value as Record<string, unknown>).map(([name, nested]) => ({
          name,
          shape: infer(nested),
          optional: false,
        })),
      };
    default:
      return { kind: 'unknown' };
  }
}

/** Joins two observed shapes: fields missing on either side become optional; `null` marks nullability. */
function mergeShapes(a: Shape, b: Shape): Shape {
  if (a.kind === 'object' && b.kind === 'object') {
    const names = [...new Set([...a.fields.map((f) => f.name), ...b.fields.map((f) => f.name)])];

    return {
      kind: 'object',
      fields: names.map((name) => {
        const left = a.fields.find((f) => f.name === name);
        const right = b.fields.find((f) => f.name === name);

        return {
          name,
          shape: left && right ? mergeShapes(left.shape, right.shape) : ((left ?? right)?.shape ?? { kind: 'unknown' }),
          optional: !left || !right || left.optional || right.optional,
        };
      }),
    };
  }
  if (a.kind === 'array' && b.kind === 'array') {
    return { kind: 'array', item: mergeShapes(a.item, b.item) };
  }
  if (a.kind === b.kind) {
    return a;
  }
  if ((a.kind === 'integer' && b.kind === 'number') || (a.kind === 'number' && b.kind === 'integer')) {
    return { kind: 'number' };
  }
  if (a.kind === 'unknown' || a.kind === 'null') {
    return b.kind === 'null' ? a : b;
  }

  return { kind: 'unknown' };
}

/* ------------------------------------------------------------------ naming */

export function pascalCase(value: string): string {
  const words = value.match(/[A-Za-z0-9]+/g) ?? [];
  const joined = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');

  return /^\d/.test(joined) ? `T${joined}` : joined || 'Item';
}

const singular = (word: string): string =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

/** Collects every nested object as a named type, deduplicating names. */
function collect(root: Shape, rootName: string): { root: Shape; named: Map<Shape, string>; order: Named[] } {
  const named = new Map<Shape, string>();
  const order: Named[] = [];
  const used = new Set<string>();

  const unique = (base: string): string => {
    let name = base;
    let counter = 2;

    while (used.has(name)) {
      name = `${base}${String(counter)}`;
      counter += 1;
    }
    used.add(name);

    return name;
  };

  const visit = (shape: Shape, hint: string): void => {
    if (shape.kind === 'array') {
      visit(shape.item, singular(hint));
    } else if (shape.kind === 'object') {
      const name = unique(pascalCase(hint));

      named.set(shape, name);
      order.push({ name, fields: shape.fields });
      shape.fields.forEach((field) => {
        visit(field.shape, field.name);
      });
    }
  };

  visit(root, rootName);

  return { root, named, order };
}

/* ------------------------------------------------------------------ rendering */

interface Language {
  scalar: Record<'string' | 'integer' | 'number' | 'boolean' | 'null' | 'unknown', string>;
  array: (item: string) => string;
  nullable: (type: string) => string;
}

const languages: Record<Exclude<TypeTarget, 'zod' | 'php'>, Language> = {
  typescript: {
    scalar: {
      string: 'string',
      integer: 'number',
      number: 'number',
      boolean: 'boolean',
      null: 'null',
      unknown: 'unknown',
    },
    array: (item) => `${item}[]`,
    nullable: (type) => `${type} | null`,
  },
  go: {
    scalar: { string: 'string', integer: 'int64', number: 'float64', boolean: 'bool', null: 'any', unknown: 'any' },
    array: (item) => `[]${item}`,
    nullable: (type) => (type === 'any' ? type : `*${type}`),
  },
  python: {
    scalar: { string: 'str', integer: 'int', number: 'float', boolean: 'bool', null: 'None', unknown: 'Any' },
    array: (item) => `list[${item}]`,
    nullable: (type) => `${type} | None`,
  },
};

function typeOf(shape: Shape, named: Map<Shape, string>, language: Language): string {
  if (shape.kind === 'array') {
    return language.array(typeOf(shape.item, named, language));
  }
  if (shape.kind === 'object') {
    return named.get(shape) ?? 'unknown';
  }

  return language.scalar[shape.kind];
}

const isIdentifier = (value: string): boolean => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(value);
const quoteKey = (value: string): string => (isIdentifier(value) ? value : JSON.stringify(value));

function renderTypeScript(order: Named[], named: Map<Shape, string>): string {
  return order
    .map(({ name, fields }) => {
      const lines = fields.map(
        (field) =>
          `  ${quoteKey(field.name)}${field.optional ? '?' : ''}: ${typeOf(field.shape, named, languages.typescript)};`,
      );

      return `export interface ${name} {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');
}

function zodOf(shape: Shape, named: Map<Shape, string>): string {
  switch (shape.kind) {
    case 'array':
      return `z.array(${zodOf(shape.item, named)})`;
    case 'object':
      return `${named.get(shape) ?? 'unknown'}Schema`;
    case 'integer':
      return 'z.number().int()';
    case 'number':
      return 'z.number()';
    case 'string':
      return 'z.string()';
    case 'boolean':
      return 'z.boolean()';
    case 'null':
      return 'z.null()';
    default:
      return 'z.unknown()';
  }
}

function renderZod(order: Named[], named: Map<Shape, string>): string {
  // Children first, so every schema is declared before it is referenced.
  const schemas = [...order].reverse().map(({ name, fields }) => {
    const lines = fields.map(
      (field) => `  ${quoteKey(field.name)}: ${zodOf(field.shape, named)}${field.optional ? '.optional()' : ''},`,
    );

    return `export const ${name}Schema = z.object({\n${lines.join('\n')}\n});`;
  });
  const first = order[0]?.name ?? 'Root';

  return `import { z } from 'zod';\n\n${schemas.join('\n\n')}\n\nexport type ${first} = z.infer<typeof ${first}Schema>;`;
}

function goName(value: string): string {
  const name = pascalCase(value);

  return name.replace(/Id\b/g, 'ID').replace(/Url\b/g, 'URL');
}

function renderGo(order: Named[], named: Map<Shape, string>): string {
  return order
    .map(({ name, fields }) => {
      const lines = fields.map((field) => {
        const type = typeOf(field.shape, named, languages.go);
        const optional = field.optional && !type.startsWith('[]') && !type.startsWith('*') && type !== 'any';

        return `\t${goName(field.name)} ${optional ? '*' : ''}${type} \`json:"${field.name}${field.optional ? ',omitempty' : ''}"\``;
      });

      return `type ${name} struct {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');
}

function phpType(shape: Shape, named: Map<Shape, string>): string {
  switch (shape.kind) {
    case 'array':
      return 'array';
    case 'object':
      return named.get(shape) ?? 'mixed';
    case 'integer':
      return 'int';
    case 'number':
      return 'float';
    case 'string':
      return 'string';
    case 'boolean':
      return 'bool';
    default:
      return 'mixed';
  }
}

const camel = (value: string): string => {
  const name = pascalCase(value);

  return name.charAt(0).toLowerCase() + name.slice(1);
};

function renderPhp(order: Named[], named: Map<Shape, string>): string {
  const classes = order.map(({ name, fields }) => {
    // Required parameters must come before optional ones in PHP.
    const sorted = [...fields].sort((a, b) => Number(a.optional) - Number(b.optional));
    const params = sorted.map((field) => {
      const type = phpType(field.shape, named);
      const nullable = field.optional && type !== 'mixed' ? `?${type}` : type;

      return `        public ${nullable} $${camel(field.name)}${field.optional ? ' = null' : ''},`;
    });
    const docs = fields
      .filter((field) => field.shape.kind === 'array')
      .map(
        (field) =>
          `     * @param list<${field.shape.kind === 'array' ? phpType(field.shape.item, named) : 'mixed'}> $${camel(field.name)}`,
      );
    const doc = docs.length > 0 ? `    /**\n${docs.join('\n')}\n     */\n` : '';

    return `final readonly class ${name}\n{\n${doc}    public function __construct(\n${params.join('\n')}\n    ) {}\n}`;
  });

  return `<?php\n\ndeclare(strict_types=1);\n\n${classes.join('\n\n')}`;
}

function renderPython(order: Named[], named: Map<Shape, string>): string {
  const classes = [...order].reverse().map(({ name, fields }) => {
    const sorted = [...fields].sort((a, b) => Number(a.optional) - Number(b.optional));
    const lines = sorted.map((field) => {
      const type = typeOf(field.shape, named, languages.python);

      return field.optional ? `    ${field.name}: ${type} | None = None` : `    ${field.name}: ${type}`;
    });

    return `@dataclass\nclass ${name}:\n${lines.join('\n') || '    pass'}`;
  });

  return `from __future__ import annotations\n\nfrom dataclasses import dataclass\nfrom typing import Any\n\n\n${classes.join('\n\n\n')}`;
}

/** Generates type definitions for `target` from a JSON sample. Arrays of objects are merged into one type. */
export function jsonToTypes(input: string, target: TypeTarget, rootName = 'Root'): TypesResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  let data: unknown;

  try {
    data = JSON.parse(input);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const shape = infer(data);
  const { named, order } = collect(shape, rootName);

  if (order.length === 0) {
    return { ok: false, error: 'rootNotObject' };
  }

  const renderers: Record<TypeTarget, () => string> = {
    typescript: () => renderTypeScript(order, named),
    zod: () => renderZod(order, named),
    go: () => renderGo(order, named),
    php: () => renderPhp(order, named),
    python: () => renderPython(order, named),
  };

  return { ok: true, output: renderers[target]() };
}
