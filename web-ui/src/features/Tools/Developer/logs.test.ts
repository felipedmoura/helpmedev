import { filterLogs, logLevels, normalizeLevel, parseLogfmt, parseLogs, topMessages } from './logs';
import { LOGS_SAMPLE } from './logs.samples';

const all = new Set([...logLevels, 'none' as const]);

describe('parseLogs', () => {
  it('reads JSON lines: level, time, message, fields and stack', () => {
    const entries = parseLogs(LOGS_SAMPLE);

    expect(entries).toHaveLength(12);
    expect(entries[5]).toMatchObject({
      line: 6,
      format: 'json',
      level: 'error',
      time: '2026-11-29T10:42:03.018Z',
      message: 'payment failed',
      fields: { request_id: 'c9d4', user: { id: 42 } },
      stack: expect.stringContaining('at charge') as unknown,
    });
  });

  it('reads Monolog JSON, pino numbers and epoch times', () => {
    const [monolog, pino] = parseLogs(
      [
        '{"message":"Order failed","context":{"order":7},"level":400,"level_name":"ERROR","channel":"production","datetime":"2026-11-29T10:00:00+00:00"}',
        '{"level":30,"time":1764410400000,"msg":"hello","pid":1}',
      ].join('\n'),
    );

    expect(monolog).toMatchObject({
      level: 'error',
      message: 'Order failed',
      fields: { channel: 'production', context: { order: 7 } },
    });
    expect(monolog?.fields).not.toHaveProperty('level');
    expect(pino).toMatchObject({ level: 'info', time: '2025-11-29T10:00:00.000Z', fields: { pid: 1 } });
  });

  it('reads Laravel text logs and folds the stack trace into the entry', () => {
    const entries = parseLogs(
      [
        '[2026-11-29 10:42:01] production.ERROR: Division by zero {"userId":5,"exception":"[object] (DivisionByZeroError(code: 0))"}',
        '[stacktrace]',
        '#0 /app/Http/Controllers/ReportController.php(42): intdiv()',
        '#1 {main}',
        '"}',
        '[2026-11-29 10:42:05] production.INFO: Report sent  ',
      ].join('\n'),
    );

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      format: 'laravel',
      level: 'error',
      time: '2026-11-29 10:42:01',
      message: 'Division by zero',
      fields: { env: 'production', userId: 5 },
    });
    expect(entries[0]?.stack).toContain('#0 /app/Http/Controllers/ReportController.php(42)');
    expect(entries[1]).toMatchObject({ level: 'info', message: 'Report sent' });
  });

  it('reads logfmt (slog text handler) and plain text lines', () => {
    const [logfmt, plain, java] = parseLogs(
      [
        'time=2026-11-29T10:00:00Z level=WARN msg="disk almost full" free_gb=3',
        '2026-11-29 10:00:01,234 ERROR [main] Could not connect',
        '    at com.example.Db.connect(Db.java:10)',
      ].join('\n'),
    );

    expect(logfmt).toMatchObject({
      format: 'logfmt',
      level: 'warn',
      message: 'disk almost full',
      fields: { free_gb: '3' },
    });
    expect(plain).toMatchObject({ format: 'text', level: 'error', time: '2026-11-29 10:00:01,234' });
    expect(plain?.stack).toContain('Db.java:10');
    expect(java).toBeUndefined();
    expect(parseLogfmt('the value a=b is wrong')).toBeUndefined();
  });

  it('normalizes level names and numbers', () => {
    expect(normalizeLevel('Warning')).toBe('warn');
    expect(normalizeLevel('CRITICAL')).toBe('fatal');
    expect(normalizeLevel(250)).toBe('notice');
    expect(normalizeLevel(10)).toBe('trace');
  });
});

describe('filterLogs and topMessages', () => {
  const entries = parseLogs(LOGS_SAMPLE);

  it('filters by level, text and field', () => {
    expect(filterLogs(entries, { levels: new Set(['error']), text: '', field: '' })).toHaveLength(2);
    expect(filterLogs(entries, { levels: all, text: 'checkout', field: '' })).toHaveLength(3);
    expect(filterLogs(entries, { levels: all, text: '', field: 'user.plan=pro' }).map((entry) => entry.line)).toEqual([
      6,
    ]);
    expect(filterLogs(entries, { levels: all, text: '', field: 'status=50' }).map((entry) => entry.line)).toEqual([7]);
    expect(filterLogs(entries, { levels: all, text: '', field: 'sql' })).toHaveLength(1);
  });

  it('groups the most frequent messages', () => {
    expect(topMessages(entries, 2)).toEqual([
      { message: 'request', count: 5, level: 'info' },
      { message: 'payment failed', count: 2, level: 'error' },
    ]);
  });
});
