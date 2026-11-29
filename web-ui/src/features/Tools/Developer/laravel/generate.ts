import { guessForeignTable } from './ddl';
import {
  isSecret,
  modelName as modelOf,
  relationName,
  SPECIAL_COLUMNS,
  studly,
  tableName,
  type Column,
  type Table,
} from './table';

export type LaravelFile = 'migration' | 'model' | 'request' | 'resource' | 'factory';
export const laravelFiles: readonly LaravelFile[] = ['migration', 'model', 'request', 'resource', 'factory'];

export interface GeneratedFile {
  kind: LaravelFile;
  path: string;
  code: string;
}

const php = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const lines = (items: string[], indent: string): string => items.map((item) => `${indent}${item}`).join('\n');

const isIntegerType = (column: Column): boolean =>
  ['id', 'bigInteger', 'integer', 'smallInteger', 'tinyInteger'].includes(column.type);

/** Columns the user fills in (not id, timestamps, soft deletes). */
const fillable = (table: Table): Column[] =>
  table.columns.filter((column) => !SPECIAL_COLUMNS.has(column.name) && !(column.primary && column.type === 'id'));

const primary = (table: Table): Column | undefined =>
  table.columns.find((column) => column.primary) ?? table.columns.find((column) => column.name === 'id');

/** A foreign key to a table, by explicit constraint or the `*_id` convention. */
function foreignOf(column: Column): { table: string; column: string; onDelete?: string } | undefined {
  if (column.foreign) return column.foreign;
  if (column.name.endsWith('_id') && (isIntegerType(column) || column.type === 'uuid' || column.type === 'ulid')) {
    return { table: guessForeignTable(column.name), column: 'id' };
  }

  return undefined;
}

/* ------------------------------------------------------------------ migration */

function defaultValue(column: Column): string | undefined {
  const raw = column.default?.trim();

  if (raw === undefined) return undefined;
  if (/^(current_timestamp|now\(\))/i.test(raw)) return '->useCurrent()';
  if (/^'.*'$/s.test(raw)) return `->default(${php(raw.slice(1, -1).replace(/''/g, "'"))})`;
  if (/^(true|false)$/i.test(raw)) return `->default(${raw.toLowerCase()})`;
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    return column.type === 'boolean' ? `->default(${raw === '0' ? 'false' : 'true'})` : `->default(${raw})`;
  }

  return `->default(DB::raw(${php(raw)}))`;
}

function migrationLine(column: Column, table: Table): string {
  const name = php(column.name);
  const foreign = foreignOf(column);

  if (column.type === 'id') {
    return column.name === 'id' ? '$table->id();' : `$table->id(${name});`;
  }
  if (foreign && (isIntegerType(column) || column.type === 'uuid' || column.type === 'ulid')) {
    const method = column.type === 'uuid' ? 'foreignUuid' : column.type === 'ulid' ? 'foreignUlid' : 'foreignId';
    const conventional = foreign.table === guessForeignTable(column.name) && foreign.column === 'id';
    const constrained = conventional
      ? '->constrained()'
      : `->constrained(${php(foreign.table)}${foreign.column === 'id' ? '' : `, ${php(foreign.column)}`})`;
    const onDelete =
      { cascade: '->cascadeOnDelete()', 'set null': '->nullOnDelete()', restrict: '->restrictOnDelete()' }[
        foreign.onDelete ?? ''
      ] ?? '';

    return `$table->${method}(${name})${column.nullable ? '->nullable()' : ''}${constrained}${onDelete};`;
  }

  let call: string;

  switch (column.type) {
    case 'string':
      call = column.length && column.length !== 255 ? `string(${name}, ${column.length})` : `string(${name})`;
      break;
    case 'char':
      call = `char(${name}, ${column.length ?? 1})`;
      break;
    case 'decimal':
      call = `decimal(${name}, ${column.precision ?? 10}, ${column.scale ?? 2})`;
      break;
    case 'enum':
      call = `enum(${name}, [${(column.enumValues ?? []).map(php).join(', ')}])`;
      break;
    case 'bigInteger':
    case 'integer':
    case 'smallInteger':
    case 'tinyInteger':
      call = column.unsigned ? `unsigned${studly(column.type)}(${name})` : `${column.type}(${name})`;
      break;
    default:
      call = `${column.type}(${name})`;
  }

  const modifiers = [
    column.primary && !(table.columns.filter((item) => item.primary).length > 1) ? '->primary()' : '',
    column.nullable ? '->nullable()' : '',
    defaultValue(column) ?? '',
    column.unique ? '->unique()' : '',
  ].join('');

  return `$table->${call}${modifiers};`;
}

export function migration(table: Table, now = new Date()): GeneratedFile {
  const body: string[] = [];
  const composite = table.columns.filter((column) => column.primary);

  for (const column of table.columns) {
    if (table.timestamps && (column.name === 'created_at' || column.name === 'updated_at')) {
      if (column.name === 'created_at') body.push('$table->timestamps();');
      continue;
    }
    if (table.softDeletes && column.name === 'deleted_at') {
      body.push('$table->softDeletes();');
      continue;
    }
    body.push(migrationLine(column, table));
  }
  if (composite.length > 1) {
    body.push(`$table->primary([${composite.map((column) => php(column.name)).join(', ')}]);`);
  }

  const usesDb = body.some((line) => line.includes('DB::raw'));
  const stamp = now.toISOString().slice(0, 10).replace(/-/g, '_');

  return {
    kind: 'migration',
    path: `database/migrations/${stamp}_000000_create_${table.name}_table.php`,
    code: `<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
${usesDb ? 'use Illuminate\\Support\\Facades\\DB;\n' : ''}use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(${php(table.name)}, function (Blueprint $table) {
${lines(body, '            ')}
        });
    }

    public function down(): void
    {
        Schema::dropIfExists(${php(table.name)});
    }
};
`,
  };
}

/* ------------------------------------------------------------------ model */

function cast(column: Column): string | undefined {
  switch (column.type) {
    case 'boolean':
      return 'boolean';
    case 'json':
      return 'array';
    case 'decimal':
      return `decimal:${column.scale ?? 2}`;
    case 'float':
      return 'float';
    case 'date':
      return 'date';
    case 'dateTime':
    case 'timestamp':
      return 'datetime';
    default:
      return isSecret(column.name) && /password/.test(column.name) ? 'hashed' : undefined;
  }
}

export function model(table: Table, name = modelOf(table.name)): GeneratedFile {
  const columns = fillable(table);
  const key = primary(table);
  const relations = columns.flatMap((column) => {
    const foreign = foreignOf(column);

    return foreign ? [{ method: relationName(column.name), model: modelOf(foreign.table), column, foreign }] : [];
  });
  const casts = columns.flatMap((column) => {
    const value = cast(column);

    return value ? [`${php(column.name)} => ${php(value)},`] : [];
  });
  const hidden = columns.filter((column) => isSecret(column.name));
  const traits = [
    'HasFactory',
    ...(key?.type === 'uuid' ? ['HasUuids'] : key?.type === 'ulid' ? ['HasUlids'] : []),
    ...(table.softDeletes ? ['SoftDeletes'] : []),
  ];
  const imports = [
    ...(key?.type === 'uuid' ? ['Illuminate\\Database\\Eloquent\\Concerns\\HasUuids'] : []),
    ...(key?.type === 'ulid' ? ['Illuminate\\Database\\Eloquent\\Concerns\\HasUlids'] : []),
    'Illuminate\\Database\\Eloquent\\Factories\\HasFactory',
    'Illuminate\\Database\\Eloquent\\Model',
    ...(relations.length ? ['Illuminate\\Database\\Eloquent\\Relations\\BelongsTo'] : []),
    ...(table.softDeletes ? ['Illuminate\\Database\\Eloquent\\SoftDeletes'] : []),
  ].sort();
  const sections: string[] = [`    use ${traits.join(', ')};`];

  if (tableName(name) !== table.name) {
    sections.push(`    protected $table = ${php(table.name)};`);
  }
  if (key && key.name !== 'id') {
    sections.push(`    protected $primaryKey = ${php(key.name)};`);
  }
  if (key && !isIntegerType(key) && key.type !== 'uuid' && key.type !== 'ulid') {
    sections.push(`    public $incrementing = false;\n\n    protected $keyType = 'string';`);
  }
  if (!table.timestamps) {
    sections.push('    public $timestamps = false;');
  }
  sections.push(
    `    /** @var list<string> */\n    protected $fillable = [\n${lines(
      columns.map((column) => `${php(column.name)},`),
      '        ',
    )}\n    ];`,
  );
  if (hidden.length) {
    sections.push(
      `    /** @var list<string> */\n    protected $hidden = [\n${lines(
        hidden.map((column) => `${php(column.name)},`),
        '        ',
      )}\n    ];`,
    );
  }
  if (casts.length) {
    sections.push(
      `    /** @return array<string, string> */\n    protected function casts(): array\n    {\n        return [\n${lines(casts, '            ')}\n        ];\n    }`,
    );
  }
  for (const relation of relations) {
    const conventional =
      relation.column.name === `${relation.foreign.table.replace(/s$/, '')}_id` ||
      relation.foreign.table === guessForeignTable(relation.column.name);
    const args = conventional ? `${relation.model}::class` : `${relation.model}::class, ${php(relation.column.name)}`;

    sections.push(
      `    /** @return BelongsTo<${relation.model}, $this> */\n    public function ${relation.method}(): BelongsTo\n    {\n        return $this->belongsTo(${args});\n    }`,
    );
  }

  return {
    kind: 'model',
    path: `app/Models/${name}.php`,
    code: `<?php

namespace App\\Models;

${imports.map((item) => `use ${item};`).join('\n')}

class ${name} extends Model
{
${sections.join('\n\n')}
}
`,
  };
}

/* ------------------------------------------------------------------ form request */

function rules(column: Column, table: Table): string[] {
  const result: string[] = [
    column.nullable ? "'nullable'" : column.default !== undefined ? "'sometimes'" : "'required'",
  ];
  const foreign = foreignOf(column);
  const name = column.name;

  switch (column.type) {
    case 'boolean':
      result.push("'boolean'");
      break;
    case 'bigInteger':
    case 'integer':
    case 'smallInteger':
    case 'tinyInteger':
    case 'id':
      result.push("'integer'");
      if (column.unsigned) result.push("'min:0'");
      break;
    case 'decimal':
      result.push("'numeric'", `'decimal:0,${column.scale ?? 2}'`);
      break;
    case 'float':
      result.push("'numeric'");
      break;
    case 'date':
    case 'dateTime':
    case 'timestamp':
      result.push("'date'");
      break;
    case 'time':
      result.push("'date_format:H:i:s'");
      break;
    case 'json':
      result.push("'array'");
      break;
    case 'uuid':
      result.push("'uuid'");
      break;
    case 'ulid':
      result.push("'ulid'");
      break;
    case 'enum':
      result.push(`Rule::in([${(column.enumValues ?? []).map(php).join(', ')}])`);
      break;
    default:
      result.push("'string'");
      if (/(^|_)email($|_)/.test(name)) result.push("'email'");
      if (/(^|_)(url|website|link)($|_)/.test(name)) result.push("'url'");
      if (/password/.test(name)) result.push("'min:8'");
      if (column.type === 'string' || column.type === 'char') result.push(`'max:${column.length ?? 255}'`);
  }
  if (foreign) {
    result.push(`'exists:${foreign.table},${foreign.column}'`);
  }
  if (column.unique) {
    result.push(`Rule::unique(${php(table.name)}, ${php(name)})`);
  }

  return result;
}

export function formRequest(table: Table, name = modelOf(table.name)): GeneratedFile {
  const entries = fillable(table).map((column) => `${php(column.name)} => [${rules(column, table).join(', ')}],`);
  const usesRule = entries.some((entry) => entry.includes('Rule::'));

  return {
    kind: 'request',
    path: `app/Http/Requests/Store${name}Request.php`,
    code: `<?php

namespace App\\Http\\Requests;

use App\\Models\\${name};
use Illuminate\\Contracts\\Validation\\ValidationRule;
use Illuminate\\Foundation\\Http\\FormRequest;
${usesRule ? 'use Illuminate\\Validation\\Rule;\n' : ''}
class Store${name}Request extends FormRequest
{
    public function authorize(): bool
    {
        // Needs a policy with a create() method; adjust to your authorization rules.
        return $this->user()?->can('create', ${name}::class) ?? false;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
${lines(entries, '            ')}
        ];
    }
}
`,
  };
}

/* ------------------------------------------------------------------ resource */

export function resource(table: Table, name = modelOf(table.name)): GeneratedFile {
  const entries = table.columns
    .filter((column) => !isSecret(column.name))
    .map((column) => {
      const value =
        ['date', 'dateTime', 'timestamp'].includes(column.type) && column.name !== 'deleted_at'
          ? `$this->${column.name}?->${column.type === 'date' ? 'toDateString' : 'toIso8601String'}()`
          : `$this->${column.name}`;

      return `${php(column.name)} => ${column.name === 'deleted_at' ? `$this->when($this->${column.name} !== null, fn () => $this->${column.name}?->toIso8601String())` : value},`;
    });
  const relations = fillable(table).flatMap((column) =>
    foreignOf(column)
      ? [`${php(relationName(column.name))} => $this->whenLoaded(${php(relationName(column.name))}),`]
      : [],
  );

  return {
    kind: 'resource',
    path: `app/Http/Resources/${name}Resource.php`,
    code: `<?php

namespace App\\Http\\Resources;

use Illuminate\\Http\\Request;
use Illuminate\\Http\\Resources\\Json\\JsonResource;

/** @mixin \\App\\Models\\${name} */
class ${name}Resource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
${lines([...entries, ...relations], '            ')}
        ];
    }
}
`,
  };
}

/* ------------------------------------------------------------------ factory */

const FAKER_BY_NAME: [RegExp, string][] = [
  [/(^|_)email($|_)/, 'safeEmail()'],
  [/^(name|full_name)$/, 'name()'],
  [/^first_name$/, 'firstName()'],
  [/^last_name$/, 'lastName()'],
  [/^(user_?name|login|nickname)$/, 'userName()'],
  [/(^|_)(phone|mobile|cell)($|_)/, 'phoneNumber()'],
  [/^(address|street_address)$/, 'streetAddress()'],
  [/(^|_)city($|_)/, 'city()'],
  [/^(state|province|region)$/, 'state()'],
  [/^country$/, 'country()'],
  [/^country_code$/, 'countryCode()'],
  [/(^|_)(zip|zipcode|postcode|postal_code|cep)($|_)/, 'postcode()'],
  [/(^|_)(company|company_name)($|_)/, 'company()'],
  [/^(title|subject|headline)$/, 'sentence(4)'],
  [/^slug$/, 'slug()'],
  [/(^|_)(description|body|content|notes?|bio|summary|comment)($|_)/, 'paragraph()'],
  [/(^|_)(url|website|link)($|_)/, 'url()'],
  [/(^|_)(image|avatar|photo|picture|thumbnail)(_url)?$/, 'imageUrl()'],
  [/(^|_)ip(_address)?$/, 'ipv4()'],
  [/(^|_)(color|colour)$/, 'hexColor()'],
  [/(^|_)(currency)$/, 'currencyCode()'],
  [/(^|_)(locale|language)$/, 'locale()'],
  [/^(lat|latitude)$/, 'latitude()'],
  [/^(lng|lon|longitude)$/, 'longitude()'],
  [/(^|_)(age)$/, 'numberBetween(18, 90)'],
  [/(^|_)(quantity|qty|stock)$/, 'numberBetween(1, 100)'],
  [/(^|_)(price|amount|total|subtotal|cost|balance)$/, 'randomFloat(2, 1, 1000)'],
];

function fakerFor(column: Column): string {
  if (/password/.test(column.name)) return "Hash::make('password')";

  const byName = FAKER_BY_NAME.find(([pattern]) => pattern.test(column.name))?.[1];
  const unique = column.unique ? 'unique()->' : '';
  let call: string;

  switch (column.type) {
    case 'boolean':
      call = 'boolean()';
      break;
    case 'bigInteger':
    case 'integer':
    case 'smallInteger':
      call = byName && /number|random/.test(byName) ? byName : 'numberBetween(1, 1000)';
      break;
    case 'tinyInteger':
      call = 'numberBetween(0, 100)';
      break;
    case 'decimal':
    case 'float':
      call = byName && /random|latitude|longitude/.test(byName) ? byName : `randomFloat(${column.scale ?? 2}, 0, 1000)`;
      break;
    case 'date':
      call = 'date()';
      break;
    case 'dateTime':
    case 'timestamp':
      call = 'dateTime()';
      break;
    case 'time':
      call = 'time()';
      break;
    case 'uuid':
      call = 'uuid()';
      break;
    case 'ulid':
      return 'Str::ulid()';
    case 'json':
      return '[]';
    case 'enum':
      call = `randomElement([${(column.enumValues ?? []).map(php).join(', ')}])`;
      break;
    case 'text':
    case 'longText':
      call = byName ?? 'paragraph()';
      break;
    case 'char':
      call = column.length === 2 ? 'countryCode()' : `lexify('${'?'.repeat(Math.min(column.length ?? 1, 10))}')`;
      break;
    default:
      call = byName ?? ((column.length ?? 255) < 30 ? 'word()' : 'words(3, true)');
  }

  return `fake()->${unique}${call}`;
}

export function factory(table: Table, name = modelOf(table.name)): GeneratedFile {
  const columns = fillable(table);
  const related = new Set<string>();
  const entries = columns.map((column) => {
    const foreign = foreignOf(column);

    if (foreign) {
      const other = modelOf(foreign.table);

      if (other !== name) related.add(other);

      return `${php(column.name)} => ${other === name ? 'null' : `${other}::factory()`},`;
    }

    return `${php(column.name)} => ${column.nullable && column.type !== 'boolean' ? `fake()->optional()->${fakerFor(column).replace(/^fake\(\)->/, '')}` : fakerFor(column)},`;
  });
  const fixed = entries.map((entry) => entry.replace(/fake\(\)->optional\(\)->(Hash::make|Str::ulid|\[\])/, '$1'));
  const imports = [
    ...[...related].map((model) => `App\\Models\\${model}`),
    `App\\Models\\${name}`,
    'Illuminate\\Database\\Eloquent\\Factories\\Factory',
    ...(fixed.some((entry) => entry.includes('Hash::')) ? ['Illuminate\\Support\\Facades\\Hash'] : []),
    ...(fixed.some((entry) => entry.includes('Str::')) ? ['Illuminate\\Support\\Str'] : []),
  ].sort();

  return {
    kind: 'factory',
    path: `database/factories/${name}Factory.php`,
    code: `<?php

namespace Database\\Factories;

${imports.map((item) => `use ${item};`).join('\n')}

/** @extends Factory<${name}> */
class ${name}Factory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
${lines(fixed, '            ')}
        ];
    }
}
`,
  };
}

export function generateAll(table: Table, name?: string, now?: Date): GeneratedFile[] {
  const model_ = name?.trim() ? studly(name) : modelOf(table.name);

  return [
    migration(table, now),
    model(table, model_),
    formRequest(table, model_),
    resource(table, model_),
    factory(table, model_),
  ];
}
