export type Level = 'ok' | 'info' | 'warn' | 'fail';

export interface Finding {
  /** Translation key suffix: `finding_<code>`. */
  code: string;
  level: Level;
  params?: Record<string, string | number>;
}

export interface Analysis {
  record?: string;
  findings: Finding[];
}

const clean = (value: string): string => value.trim().replace(/^"|"$/g, '').replace(/"\s*"/g, '');

/** SPF (RFC 7208): finds the record, checks the final `all` and counts the mechanisms that cost a DNS lookup. */
export function analyzeSpf(txts: readonly string[]): Analysis {
  const records = txts.map(clean).filter((value) => /^v=spf1(\s|$)/i.test(value));

  if (records.length === 0) {
    return { findings: [{ code: 'spf_missing', level: 'fail' }] };
  }
  if (records.length > 1) {
    return { record: records[0], findings: [{ code: 'spf_multiple', level: 'fail', params: { n: records.length } }] };
  }

  const record = records[0] ?? '';
  const terms = record.split(/\s+/).slice(1);
  const findings: Finding[] = [];
  const all = terms.find((term) => /^[+\-~?]?all$/i.test(term));
  const redirect = terms.some((term) => /^redirect=/i.test(term));

  if (all) {
    const qualifier = /^[+\-~?]/.test(all) ? all.charAt(0) : '+';

    findings.push(
      qualifier === '-'
        ? { code: 'spf_strict', level: 'ok' }
        : qualifier === '~'
          ? { code: 'spf_softfail', level: 'info' }
          : { code: 'spf_permissive', level: 'fail' },
    );
  } else if (!redirect) {
    findings.push({ code: 'spf_no_all', level: 'warn' });
  }

  const lookups = terms.filter((term) =>
    /^[+\-~?]?(include:|a(:|\/|$)|mx(:|\/|$)|ptr|exists:)|^redirect=/i.test(term),
  ).length;

  findings.push(
    lookups > 10
      ? { code: 'spf_lookups', level: 'fail', params: { n: lookups } }
      : { code: 'spf_lookups_ok', level: 'ok', params: { n: lookups } },
  );

  if (terms.some((term) => /^[+\-~?]?ptr/i.test(term))) {
    findings.push({ code: 'spf_ptr', level: 'warn' });
  }

  return { record, findings };
}

function tags(record: string): Map<string, string> {
  return new Map(
    record
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=');

        return index < 0
          ? ([part.toLowerCase(), ''] as const)
          : ([part.slice(0, index).trim().toLowerCase(), part.slice(index + 1).trim()] as const);
      }),
  );
}

/** DMARC (RFC 7489) record found at `_dmarc.<domain>`. */
export function analyzeDmarc(txts: readonly string[]): Analysis {
  const records = txts.map(clean).filter((value) => /^v=DMARC1\s*(;|$)/i.test(value));

  if (records.length === 0) {
    return { findings: [{ code: 'dmarc_missing', level: 'fail' }] };
  }

  const record = records[0] ?? '';
  const parsed = tags(record);
  const policy = parsed.get('p')?.toLowerCase();
  const findings: Finding[] = [];

  if (records.length > 1) {
    findings.push({ code: 'dmarc_multiple', level: 'fail' });
  }

  if (policy === 'reject') {
    findings.push({ code: 'dmarc_reject', level: 'ok' });
  } else if (policy === 'quarantine') {
    findings.push({ code: 'dmarc_quarantine', level: 'ok' });
  } else if (policy === 'none') {
    findings.push({ code: 'dmarc_none', level: 'warn' });
  } else {
    findings.push({ code: 'dmarc_invalid', level: 'fail' });
  }

  const pct = Number(parsed.get('pct') ?? '100');

  if (Number.isFinite(pct) && pct < 100) {
    findings.push({ code: 'dmarc_pct', level: 'warn', params: { pct } });
  }
  if (!parsed.get('rua')) {
    findings.push({ code: 'dmarc_no_rua', level: 'warn' });
  }

  return { record, findings };
}

/** DKIM (RFC 6376) key record at `<selector>._domainkey.<domain>`. */
export function analyzeDkim(txts: readonly string[]): Analysis {
  const record = txts.map(clean).find((value) => /(^|;)\s*p=/i.test(value));

  if (!record) {
    return { findings: [{ code: 'dkim_none', level: 'info' }] };
  }

  const parsed = tags(record);
  const key = (parsed.get('p') ?? '').replace(/\s+/g, '');
  const findings: Finding[] = [];

  if (key === '') {
    return { record, findings: [{ code: 'dkim_revoked', level: 'fail' }] };
  }

  const bytes = Math.floor((key.length * 3) / 4);

  if (parsed.get('k')?.toLowerCase() === 'ed25519') {
    findings.push({ code: 'dkim_ed25519', level: 'ok' });
  } else if (bytes < 220) {
    findings.push({ code: 'dkim_weak', level: 'warn' });
  } else {
    findings.push({ code: 'dkim_strong', level: 'ok' });
  }
  if (parsed.get('t')?.split(':').includes('y')) {
    findings.push({ code: 'dkim_testing', level: 'warn' });
  }

  return { record, findings };
}

export const commonSelectors = ['default', 'google', 'selector1', 'selector2', 'k1', 's1'] as const;

export function normalizeDomain(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^[^@]*@/, '')
    .replace(/[/?#:].*$/, '')
    .replace(/\.$/, '');
}

export const isSelector = (value: string): boolean =>
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/.test(value);
