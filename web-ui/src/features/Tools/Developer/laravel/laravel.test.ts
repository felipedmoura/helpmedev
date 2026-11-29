import { parseCreateTable } from './ddl';
import { tableFromJson } from './fromJson';
import { generateAll } from './generate';
import { DDL_SAMPLE, JSON_SAMPLE } from './samples';
import { modelName, plural, singular, tableName } from './table';

const now = new Date('2026-11-29T00:00:00Z');

describe('names', () => {
  it('converts between tables and models', () => {
    expect(modelName('order_items')).toBe('OrderItem');
    expect(modelName('categories')).toBe('Category');
    expect(modelName('addresses')).toBe('Address');
    expect(modelName('people')).toBe('Person');
    expect(tableName('OrderItem')).toBe('order_items');
    expect(plural('box')).toBe('boxes');
    expect(singular('status')).toBe('status');
  });
});

describe('parseCreateTable', () => {
  it('reads columns, types, nullability, defaults and constraints', () => {
    const result = parseCreateTable(DDL_SAMPLE);
    if (!result.ok) throw new Error(result.error);
    const byName = Object.fromEntries(result.table.columns.map((column) => [column.name, column]));

    expect(result.table).toMatchObject({ name: 'orders', timestamps: true, softDeletes: true });
    expect(byName.id).toMatchObject({ type: 'id', primary: true });
    expect(byName.customer_id).toMatchObject({
      type: 'bigInteger',
      unsigned: true,
      nullable: false,
      foreign: { table: 'customers', column: 'id', onDelete: 'cascade' },
    });
    expect(byName.code).toMatchObject({ type: 'ulid', unique: true });
    expect(byName.status).toMatchObject({
      type: 'enum',
      enumValues: ['pending', 'paid', 'shipped'],
      default: "'pending'",
    });
    expect(byName.total).toMatchObject({ type: 'decimal', precision: 10, scale: 2, default: '0' });
    expect(byName.is_gift).toMatchObject({ type: 'boolean' });
    expect(byName.notes).toMatchObject({ type: 'text', nullable: true });
    expect(result.skipped).toEqual(['KEY orders_status_index (status)']);
  });

  it('reads PostgreSQL syntax', () => {
    const result = parseCreateTable(`CREATE TABLE IF NOT EXISTS public."users" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name character varying(120) NOT NULL,
      team_id integer REFERENCES teams(id) ON DELETE SET NULL,
      settings jsonb DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    if (!result.ok) throw new Error(result.error);

    expect(result.table.name).toBe('users');
    expect(result.table.columns.map((column) => [column.name, column.type])).toEqual([
      ['id', 'uuid'],
      ['name', 'string'],
      ['team_id', 'integer'],
      ['settings', 'json'],
      ['created_at', 'timestamp'],
    ]);
    expect(result.table.columns[2]?.foreign).toEqual({ table: 'teams', column: 'id', onDelete: 'set null' });
    expect(result.table.columns[3]?.default).toBe("'{}'");
  });

  it('reports input without a table', () => {
    expect(parseCreateTable('SELECT 1')).toEqual({ ok: false, error: 'noCreateTable' });
    expect(parseCreateTable('CREATE TABLE x ()')).toEqual({ ok: false, error: 'noColumns' });
  });
});

describe('tableFromJson', () => {
  it('infers columns from sample records', () => {
    const result = tableFromJson(JSON_SAMPLE, 'posts');
    if (!result.ok) throw new Error(result.error);
    const byName = Object.fromEntries(result.table.columns.map((column) => [column.name, column]));

    expect(byName.id).toMatchObject({ type: 'id' });
    expect(byName.author_id).toMatchObject({ type: 'bigInteger', foreign: { table: 'authors' } });
    expect(byName.rating).toMatchObject({ type: 'decimal' });
    expect(byName.tags).toMatchObject({ type: 'json' });
    expect(byName.published_at).toMatchObject({ type: 'timestamp', nullable: true });
    expect(result.table.timestamps).toBe(true);
    expect(tableFromJson('{', 'x')).toEqual({ ok: false, error: 'json' });
    expect(tableFromJson('[1]', 'x')).toEqual({ ok: false, error: 'notObject' });
  });
});

describe('generateAll', () => {
  const result = parseCreateTable(DDL_SAMPLE);
  if (!result.ok) throw new Error(result.error);
  const [migration, model, request, resource, factory] = generateAll(result.table, undefined, now);

  it('writes the migration', () => {
    expect(migration?.path).toBe('database/migrations/2026_11_29_000000_create_orders_table.php');
    expect(migration?.code).toContain('$table->id();');
    expect(migration?.code).toContain("$table->foreignId('customer_id')->constrained()->cascadeOnDelete();");
    expect(migration?.code).toContain("$table->enum('status', ['pending', 'paid', 'shipped'])->default('pending');");
    expect(migration?.code).toContain("$table->string('email', 191);");
    expect(migration?.code).toContain("$table->decimal('total', 10, 2)->default(0);");
    expect(migration?.code).toContain("$table->boolean('is_gift')->default(false);");
    expect(migration?.code).toContain("$table->ulid('code')->unique();");
    expect(migration?.code).toContain('$table->timestamps();');
    expect(migration?.code).toContain('$table->softDeletes();');
    expect(migration?.code).not.toContain('created_at');
  });

  it('writes the model with fillable, casts and relations', () => {
    expect(model?.path).toBe('app/Models/Order.php');
    expect(model?.code).toContain('use HasFactory, SoftDeletes;');
    expect(model?.code).toContain("'customer_id',");
    expect(model?.code).not.toMatch(/'id',|'created_at',/);
    expect(model?.code).toContain("'total' => 'decimal:2',");
    expect(model?.code).toContain("'meta' => 'array',");
    expect(model?.code).toContain('return $this->belongsTo(Customer::class);');
  });

  it('writes validation rules, the resource and the factory', () => {
    expect(request?.code).toContain("'customer_id' => ['required', 'integer', 'min:0', 'exists:customers,id'],");
    expect(request?.code).toContain("'status' => ['sometimes', Rule::in(['pending', 'paid', 'shipped'])],");
    expect(request?.code).toContain("'email' => ['required', 'string', 'email', 'max:191'],");
    expect(request?.code).toContain("'notes' => ['nullable', 'string'],");
    expect(request?.code).toContain("Rule::unique('orders', 'code')");
    expect(request?.code).toContain("$this->user()?->can('create', Order::class) ?? false");
    expect(resource?.code).toContain("'paid_at' => $this->paid_at?->toIso8601String(),");
    expect(resource?.code).toContain("'customer' => $this->whenLoaded('customer'),");
    expect(factory?.code).toContain("'customer_id' => Customer::factory(),");
    expect(factory?.code).toContain("'email' => fake()->safeEmail(),");
    expect(factory?.code).toContain("'status' => fake()->randomElement(['pending', 'paid', 'shipped']),");
    expect(factory?.code).toContain("'code' => Str::ulid(),");
    expect(factory?.code).toContain('use Illuminate\\Support\\Str;');
  });

  it('hides secrets and honors a custom model name', () => {
    const users = parseCreateTable(
      'CREATE TABLE app_users (id serial primary key, email varchar(255) not null unique, password varchar(255) not null)',
    );
    if (!users.ok) throw new Error(users.error);
    const [, userModel, , userResource, userFactory] = generateAll(users.table, 'User', now);

    expect(userModel?.code).toContain("protected $table = 'app_users';");
    expect(userModel?.code).toContain("'password' => 'hashed',");
    expect(userModel?.code).toContain('protected $hidden');
    expect(userModel?.code).toContain('public $timestamps = false;');
    expect(userResource?.code).not.toContain('password');
    expect(userFactory?.code).toContain("'password' => Hash::make('password'),");
    expect(userFactory?.code).toContain("'email' => fake()->unique()->safeEmail(),");
  });
});
