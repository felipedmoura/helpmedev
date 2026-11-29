import { analyzeDkim, analyzeDmarc, analyzeSpf, normalizeDomain } from './emailAuth';

const codes = (analysis: { findings: { code: string }[] }) => analysis.findings.map((finding) => finding.code);

describe('SPF', () => {
  it('flags a missing or duplicated record', () => {
    expect(codes(analyzeSpf(['google-site-verification=abc']))).toEqual(['spf_missing']);
    expect(codes(analyzeSpf(['v=spf1 -all', 'v=spf1 +all']))).toEqual(['spf_multiple']);
  });

  it('grades the final qualifier', () => {
    expect(codes(analyzeSpf(['v=spf1 include:_spf.google.com -all']))).toContain('spf_strict');
    expect(codes(analyzeSpf(['"v=spf1 mx ~all"']))).toContain('spf_softfail');
    expect(codes(analyzeSpf(['v=spf1 +all']))).toContain('spf_permissive');
    expect(codes(analyzeSpf(['v=spf1 ?all']))).toContain('spf_permissive');
    expect(codes(analyzeSpf(['v=spf1 a']))).toContain('spf_no_all');
    expect(codes(analyzeSpf(['v=spf1 redirect=_spf.example.org']))).not.toContain('spf_no_all');
  });

  it('counts DNS-lookup mechanisms and warns about ptr', () => {
    const includes = Array.from({ length: 11 }, (_v, index) => `include:s${String(index)}.example.org`).join(' ');
    const many = analyzeSpf([`v=spf1 ${includes} -all`]);

    expect(many.findings.find((finding) => finding.code === 'spf_lookups')?.params).toEqual({ n: 11 });
    expect(codes(analyzeSpf(['v=spf1 ip4:1.2.3.4 ptr -all']))).toEqual(['spf_strict', 'spf_lookups_ok', 'spf_ptr']);
    expect(analyzeSpf(['v=spf1 ip4:1.2.3.4 ip6:::1 -all']).findings[1]?.params).toEqual({ n: 0 });
  });
});

describe('DMARC', () => {
  it('grades the policy and reports missing reporting or partial rollout', () => {
    expect(codes(analyzeDmarc([]))).toEqual(['dmarc_missing']);
    expect(codes(analyzeDmarc(['v=DMARC1; p=reject; rua=mailto:a@b.c']))).toEqual(['dmarc_reject']);
    expect(codes(analyzeDmarc(['v=DMARC1; p=quarantine; pct=25; rua=mailto:a@b.c']))).toEqual([
      'dmarc_quarantine',
      'dmarc_pct',
    ]);
    expect(codes(analyzeDmarc(['v=DMARC1; p=none']))).toEqual(['dmarc_none', 'dmarc_no_rua']);
    expect(codes(analyzeDmarc(['v=DMARC1; rua=mailto:a@b.c']))).toEqual(['dmarc_invalid']);
  });
});

describe('DKIM', () => {
  it('detects missing, revoked, weak and strong keys', () => {
    expect(codes(analyzeDkim([]))).toEqual(['dkim_none']);
    expect(codes(analyzeDkim(['v=DKIM1; k=rsa; p=']))).toEqual(['dkim_revoked']);
    expect(codes(analyzeDkim([`v=DKIM1; p=${'A'.repeat(216)}`]))).toEqual(['dkim_weak']);
    expect(codes(analyzeDkim([`v=DKIM1; p=${'A'.repeat(392)}; t=y`]))).toEqual(['dkim_strong', 'dkim_testing']);
    expect(codes(analyzeDkim(['v=DKIM1; k=ed25519; p=abcd']))).toEqual(['dkim_ed25519']);
  });
});

describe('normalizeDomain', () => {
  it('accepts addresses and URLs', () => {
    expect(normalizeDomain(' Ana@Example.COM ')).toBe('example.com');
    expect(normalizeDomain('https://mail.example.org/path')).toBe('mail.example.org');
  });
});
