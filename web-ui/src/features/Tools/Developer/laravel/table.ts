export type ColumnType =
  | 'id'
  | 'bigInteger'
  | 'integer'
  | 'smallInteger'
  | 'tinyInteger'
  | 'decimal'
  | 'float'
  | 'boolean'
  | 'string'
  | 'char'
  | 'text'
  | 'longText'
  | 'json'
  | 'date'
  | 'dateTime'
  | 'timestamp'
  | 'time'
  | 'uuid'
  | 'ulid'
  | 'enum'
  | 'binary';

export interface Column {
  name: string;
  type: ColumnType;
  length?: number;
  precision?: number;
  scale?: number;
  unsigned?: boolean;
  nullable: boolean;
  unique: boolean;
  primary?: boolean;
  /** Raw default as written: `'pending'`, `0`, `true`, `CURRENT_TIMESTAMP`. */
  default?: string;
  enumValues?: string[];
  foreign?: { table: string; column: string; onDelete?: string };
}

export interface Table {
  name: string;
  columns: Column[];
  /** created_at + updated_at found. */
  timestamps: boolean;
  /** deleted_at found. */
  softDeletes: boolean;
}

const IRREGULAR: Record<string, string> = {
  people: 'person',
  children: 'child',
  men: 'man',
  women: 'woman',
  data: 'data',
  news: 'news',
  media: 'media',
};

export function singular(word: string): string {
  const lower = word.toLowerCase();

  if (IRREGULAR[lower]) return IRREGULAR[lower];
  if (/[^aeiou]ies$/.test(lower)) return word.slice(0, -3) + 'y';
  if (/(ss|x|z|ch|sh|us)es$/.test(lower)) return word.slice(0, -2);
  if (/ses$/.test(lower)) return word.slice(0, -1);
  if (/s$/.test(lower) && !/(ss|us|is)$/.test(lower)) return word.slice(0, -1);

  return word;
}

export function plural(word: string): string {
  const lower = word.toLowerCase();
  const irregular = Object.entries(IRREGULAR).find(([, one]) => one === lower)?.[0];

  if (irregular) return irregular;
  if (/[^aeiou]y$/.test(lower)) return word.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/.test(lower)) return word + 'es';

  return word + 's';
}

const words = (value: string): string[] =>
  value
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .split(/[^A-Za-z\d]+/)
    .filter(Boolean)
    .map((part) => part.toLowerCase());

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

export const studly = (value: string): string => words(value).map(capitalize).join('');
export const camel = (value: string): string => {
  const result = studly(value);

  return result.charAt(0).toLowerCase() + result.slice(1);
};
export const snake = (value: string): string => words(value).join('_');

/** "order_items" → "OrderItem". */
export function modelName(table: string): string {
  const parts = words(table);
  const last = parts.pop() ?? 'item';

  return studly([...parts, singular(last)].join('_'));
}

/** "OrderItem" → "order_items". */
export function tableName(model: string): string {
  const parts = words(model);
  const last = parts.pop() ?? 'item';

  return [...parts, plural(last)].join('_');
}

/** "customer_id" → "customer"; "billing_address_id" → "billingAddress". */
export const relationName = (column: string): string => camel(column.replace(/_id$/, ''));

export const SPECIAL_COLUMNS = new Set(['id', 'created_at', 'updated_at', 'deleted_at']);

export const isSecret = (name: string): boolean =>
  /(^|_)(password|remember_token|secret|api_token|token)($|_)/.test(name);

export function finishTable(name: string, columns: Column[]): Table {
  const names = new Set(columns.map((column) => column.name));

  return {
    name,
    columns,
    timestamps: names.has('created_at') && names.has('updated_at'),
    softDeletes: names.has('deleted_at'),
  };
}
