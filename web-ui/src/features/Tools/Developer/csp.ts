export type CspLevel = 'ok' | 'warn' | 'fail' | 'info';

export interface CspFinding {
  code: string;
  level: CspLevel;
  params?: Record<string, string>;
}

export interface CspAnalysis {
  directives: [string, string[]][];
  findings: CspFinding[];
}

const SCRIPT_LIKE = ['script-src', 'script-src-elem', 'default-src'];

/** Parses a Content-Security-Policy header value and reports common weaknesses. */
export function analyzeCsp(policy: string): CspAnalysis | null {
  const text = policy.trim().replace(/^content-security-policy(-report-only)?:\s*/i, '');

  if (!text) {
    return null;
  }

  const directives = text
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part): [string, string[]] => {
      const [name = '', ...values] = part.split(/\s+/);

      return [name.toLowerCase(), values];
    });
  const map = new Map(directives);
  const findings: CspFinding[] = [];
  const effective = (name: string): string[] | undefined => map.get(name) ?? map.get('default-src');

  if (!map.has('default-src')) {
    findings.push({ code: 'no_default_src', level: 'warn' });
  }

  for (const name of SCRIPT_LIKE) {
    const values = map.get(name);

    if (!values) {
      continue;
    }
    if (
      values.includes("'unsafe-inline'") &&
      !values.some((value) => value.startsWith("'nonce-") || value.startsWith("'sha"))
    ) {
      findings.push({ code: 'unsafe_inline', level: 'fail', params: { directive: name } });
    }
    if (values.includes("'unsafe-eval'")) {
      findings.push({ code: 'unsafe_eval', level: 'fail', params: { directive: name } });
    }
    if (values.includes('*') || values.includes('data:') || values.includes('http:') || values.includes('https:')) {
      findings.push({ code: 'wildcard_source', level: 'fail', params: { directive: name } });
    }
  }

  const object = effective('object-src');

  if (!object || !(object.includes("'none'") || object.length === 0)) {
    findings.push({ code: 'object_src', level: 'warn' });
  }
  if (!map.has('base-uri')) {
    findings.push({ code: 'no_base_uri', level: 'warn' });
  }
  if (!map.has('frame-ancestors')) {
    findings.push({ code: 'no_frame_ancestors', level: 'warn' });
  }
  if (!map.has('form-action')) {
    findings.push({ code: 'no_form_action', level: 'info' });
  }
  if (!map.has('report-uri') && !map.has('report-to')) {
    findings.push({ code: 'no_reporting', level: 'info' });
  }
  if (map.has('script-src') && map.get('script-src')?.includes("'strict-dynamic'")) {
    findings.push({ code: 'strict_dynamic', level: 'ok' });
  }
  if (map.has('upgrade-insecure-requests')) {
    findings.push({ code: 'upgrade_insecure', level: 'ok' });
  }
  if (findings.every((finding) => finding.level === 'info' || finding.level === 'ok')) {
    findings.unshift({ code: 'solid', level: 'ok' });
  }

  return { directives, findings };
}
