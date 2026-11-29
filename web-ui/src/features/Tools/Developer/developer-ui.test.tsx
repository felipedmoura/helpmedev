import { fireEvent, screen, waitFor } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('cron explainer', () => {
  it('explains each field and lists the next runs', async () => {
    renderApp('/tools/cron-explainer#expression=0+9+*+*+1-5');

    expect(await screen.findByText('from Monday to Friday')).toBeInTheDocument();
    expect(screen.getByText('at 9')).toBeInTheDocument();
    expect(document.querySelectorAll('main ol.flex-col li').length).toBe(5);
  });

  it('shows an error for an invalid expression', async () => {
    renderApp('/tools/cron-explainer#expression=*+*');

    expect(await screen.findByRole('alert')).toHaveTextContent('exactly 5 fields');
  });
});

describe('text diff', () => {
  it('highlights added and removed lines and can ignore case', async () => {
    renderApp('/tools/text-diff');

    const changed = await screen.findByRole('textbox', { name: 'Changed' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Original' }), { target: { value: 'a\nB' } });
    fireEvent.change(changed, { target: { value: 'a\nb' } });

    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByText('−1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ignore case' }));
    expect(screen.getByText('The texts are identical.')).toBeInTheDocument();
  });
});

describe('converters', () => {
  it('converts a color and checks its contrast', async () => {
    renderApp('/tools/color-converter#color=%23000000');

    expect(await screen.findByLabelText('HEX')).toHaveTextContent('#000000');
    expect(screen.getByLabelText('Contrast ratio')).toHaveTextContent('21.00 : 1');
  });

  it('queries JSON with JSONPath', async () => {
    renderApp('/tools/jsonpath');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Matches' });
    expect(output.value).toContain('Emma');
    expect(output.value).not.toContain('Dune');
  });
});

describe('qr and totp', () => {
  it('renders a QR code preview for the content', async () => {
    renderApp('/tools/qr-code-generator');

    const image = await screen.findByRole('img', { name: 'Generated QR code' });
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });

  it('shows a one-time code for a valid secret and rejects an invalid one', async () => {
    renderApp('/tools/totp-generator');

    const code = await screen.findByLabelText('Current code');
    await waitFor(() => {
      expect(code.textContent).toMatch(/^\d{6}$/);
    });

    fireEvent.change(screen.getByRole('textbox', { name: /Secret/ }), { target: { value: '!!!' } });
    expect(await screen.findByText(/must be Base32/)).toBeInTheDocument();
  });
});

describe('http, curl, csp and bcrypt tools', () => {
  it('searches HTTP status codes', async () => {
    renderApp('/tools/http-status-codes');

    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search' }), { target: { value: '4xx' } });
    expect(screen.getByText('Not Found')).toBeInTheDocument();
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
  });

  it('converts a curl command and explains a CSP', async () => {
    renderApp('/tools/curl-converter');

    const code = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Code' });
    expect(code.value).toContain("await fetch('https://api.example.com/v1/users'");
  });

  it('flags unsafe CSP sources', async () => {
    renderApp('/tools/csp-analyzer');

    const analysis = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Analysis' });
    expect(analysis.value).toContain("script-src allows 'unsafe-inline'");
  });

  it('hashes with bcrypt and verifies the result', async () => {
    renderApp('/tools/bcrypt-hash');

    const [password, checkPassword] = await screen.findAllByRole('textbox', { name: 'Password' });
    fireEvent.change(password as HTMLElement, { target: { value: 'hunter2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hash' }));

    const hashed = await screen.findByLabelText('Hash', { selector: 'output' });
    await waitFor(() => {
      expect(hashed.textContent).toMatch(/^\$2[aby]\$10\$/);
    });

    fireEvent.change(checkPassword as HTMLElement, { target: { value: 'hunter2' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Hash to check' }), { target: { value: hashed.textContent } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('The password matches the hash.')).toBeInTheDocument();

    fireEvent.change(checkPassword as HTMLElement, { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('The password does not match.')).toBeInTheDocument();
  });
});

describe('semver calculator', () => {
  it('lists matching versions and the highest one', async () => {
    renderApp('/tools/semver-calculator#range=%5E1.2.0');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Result' });
    expect(output.value).toContain('Means: >=1.2.0 <2.0.0');
    expect(output.value).toContain('Highest match: 1.9.3');
    expect(output.value).toContain('✗ 2.0.0');
  });
});

describe('docker run to compose', () => {
  it('converts the sample command into a service', async () => {
    renderApp('/tools/docker-compose-converter');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Output' });
    expect(output.value).toContain('services:\n  web:\n    image: nginx:1.27');
    expect(output.value).toContain('- 8080:80');
  });
});

describe('redactor', () => {
  it('masks the sample and lets groups be turned off', async () => {
    renderApp('/tools/redactor');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Redacted' });
    expect(output.value).toContain('[EMAIL_1]');
    expect(output.value).toContain('postgres://app:[URL_PASSWORD_1]@db.internal');
    expect(output.value).not.toContain('AKIAIOSFODNN7EXAMPLE');

    fireEvent.click(screen.getByRole('checkbox', { name: 'E-mails' }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Redacted' }).value).toContain(
      'ana.souza@example.com',
    );
  });
});

describe('decode anything', () => {
  it('shows the layers of the sample and the decoded JSON', async () => {
    const { DecompressionStream: NodeDecompressionStream } = await import('node:stream/web');
    vi.stubGlobal('DecompressionStream', NodeDecompressionStream);
    renderApp('/tools/decode-anything');

    const layers = await screen.findByRole('list', { name: 'Layers found' });
    expect(layers).toHaveTextContent('Base64');
    expect(layers).toHaveTextContent('gzip');
    expect(layers).toHaveTextContent('JSON');
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Decoded' })).value).toContain(
      '"tool": "helpmedev"',
    );
  });
});

describe('JSON Schema', () => {
  it('generates a schema from the sample and validates data against it', async () => {
    renderApp('/tools/json-schema');

    const schema = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Schema' });
    expect(schema.value).toContain('"format": "email"');

    fireEvent.click(screen.getByRole('button', { name: 'Use to validate' }));
    const result = await screen.findByRole('region', { name: 'Result' });
    expect(result).toHaveTextContent('Valid');

    fireEvent.change(screen.getByRole('textbox', { name: 'JSON data' }), {
      target: { value: '{"id":"x","email":"ana@example.com","createdAt":"2026-11-29T10:00:00Z","items":[]}' },
    });
    expect(result).toHaveTextContent('1 error');
    expect(result).toHaveTextContent('$.id');
  });
});

describe('PostgreSQL EXPLAIN visualizer', () => {
  it('shows the sample plan with the slowest nodes and the warnings explained', async () => {
    renderApp('/tools/postgres-explain');

    const summary = await screen.findByRole('region', { name: 'Summary' });
    expect(summary).toHaveTextContent('7 nodes');
    expect(screen.getByRole('region', { name: 'Slowest nodes (own time)' })).toHaveTextContent('Seq Scan');
    expect(screen.getByRole('region', { name: 'Plan' })).toHaveTextContent('customers_pkey');
    expect(screen.getByRole('region', { name: 'What the warnings mean' })).toHaveTextContent('Sort on disk');

    fireEvent.change(screen.getByRole('textbox', { name: 'Query plan' }), { target: { value: 'hello' } });
    expect(screen.getByText(/does not look like an EXPLAIN plan/)).toBeInTheDocument();
  });
});

describe('HAR analyzer', () => {
  it('summarizes the sample, filters errors and opens the details of a request', async () => {
    renderApp('/tools/har-analyzer');

    expect(await screen.findByRole('region', { name: 'Summary' })).toHaveTextContent('11 requests');
    const list = screen.getByRole('region', { name: 'Requests' });
    expect(list).toHaveTextContent('11 of 11 requests');

    fireEvent.change(screen.getByRole('textbox', { name: 'Filter by URL' }), { target: { value: 'cart' } });
    expect(list).toHaveTextContent('1 of 11 requests');
    expect(list).toHaveTextContent('/v1/cart');
    expect(list).toHaveTextContent('Request headers');
  });
});

describe('log viewer', () => {
  it('lists the sample, toggles levels and filters by field', async () => {
    renderApp('/tools/log-viewer');

    const list = await screen.findByRole('region', { name: 'Entries' });
    expect(list).toHaveTextContent('12 of 12 entries');
    expect(screen.getByRole('region', { name: 'Most frequent messages' })).toHaveTextContent('5×');

    fireEvent.click(screen.getByRole('button', { name: /INFO/ }));
    expect(list).toHaveTextContent('5 of 12 entries');

    fireEvent.change(screen.getByRole('textbox', { name: 'Field filter' }), { target: { value: 'user.plan=pro' } });
    expect(list).toHaveTextContent('1 of 12 entries');
    expect(list).toHaveTextContent('payment failed');
  });
});

describe('Laravel kit', () => {
  it('generates the five files from the CREATE TABLE sample and from JSON', async () => {
    renderApp('/tools/laravel-kit');

    expect(await screen.findByRole('region', { name: 'Columns' })).toHaveTextContent('orders · 13 columns');
    const migration = screen.getByRole<HTMLTextAreaElement>('textbox', { name: /create_orders_table\.php$/ });
    expect(migration.value).toContain("$table->foreignId('customer_id')->constrained()->cascadeOnDelete();");

    fireEvent.click(screen.getByRole('radio', { name: 'FormRequest' }));
    expect(
      screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'app/Http/Requests/StoreOrderRequest.php' }).value,
    ).toContain("'exists:customers,id'");

    fireEvent.click(screen.getByRole('radio', { name: 'JSON sample' }));
    expect(screen.getByRole('region', { name: 'Columns' })).toHaveTextContent('posts · 11 columns');
  });
});
