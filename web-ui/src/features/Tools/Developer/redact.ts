import { isValidCnpj } from '_features/Tools/Documents/cnpj';
import { isValidCpf } from '_features/Tools/Documents/cpf';

import { parseIpv6 } from './network';

export type RedactGroup = 'secrets' | 'email' | 'ip' | 'card' | 'document' | 'phone';

export type RedactKind =
  | 'PRIVATE_KEY'
  | 'JWT'
  | 'AWS_KEY'
  | 'AWS_SECRET'
  | 'GITHUB_TOKEN'
  | 'SLACK_TOKEN'
  | 'STRIPE_KEY'
  | 'GOOGLE_KEY'
  | 'BEARER'
  | 'PASSWORD'
  | 'URL_PASSWORD'
  | 'EMAIL'
  | 'IP'
  | 'CARD'
  | 'CPF'
  | 'CNPJ'
  | 'PHONE';

interface Detector {
  kind: RedactKind;
  group: RedactGroup;
  pattern: RegExp;
  /** Index of the capture group to mask (0 = whole match), so a key name such as "password=" stays readable. */
  group_index?: number;
  verify?: (value: string) => boolean;
}

const luhn = (digits: string): boolean => {
  let sum = 0;

  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);

    if (index % 2 === 1) {
      digit *= 2;
      digit -= digit > 9 ? 9 : 0;
    }
    sum += digit;
  }

  return sum % 10 === 0;
};

/** Ordered: specific secrets first, so a token inside a URL or a JSON value is labelled by what it is. */
const DETECTORS: readonly Detector[] = [
  {
    kind: 'PRIVATE_KEY',
    group: 'secrets',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  },
  { kind: 'JWT', group: 'secrets', pattern: /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/g },
  { kind: 'AWS_KEY', group: 'secrets', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  {
    kind: 'AWS_SECRET',
    group: 'secrets',
    pattern: /(aws_secret_access_key["']?\s*[=:]\s*["']?)([A-Za-z0-9/+=]{40})/gi,
    group_index: 2,
  },
  {
    kind: 'GITHUB_TOKEN',
    group: 'secrets',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/g,
  },
  { kind: 'SLACK_TOKEN', group: 'secrets', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { kind: 'STRIPE_KEY', group: 'secrets', pattern: /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { kind: 'GOOGLE_KEY', group: 'secrets', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: 'BEARER', group: 'secrets', pattern: /(\bBearer\s+)([A-Za-z0-9._~+/-]{16,}=*)/g, group_index: 2 },
  {
    kind: 'URL_PASSWORD',
    group: 'secrets',
    pattern: /(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)([^\s@/]+)(?=@)/gi,
    group_index: 2,
  },
  {
    kind: 'PASSWORD',
    group: 'secrets',
    pattern:
      /(\b[\w-]*?(?:password|passwd|pwd|secret|token|api[_-]?key|client[_-]?secret|access[_-]?key)["']?\s*[=:]\s*["']?)([^\s"',;&}]{3,})/gi,
    group_index: 2,
  },
  { kind: 'EMAIL', group: 'email', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  {
    kind: 'CARD',
    group: 'card',
    pattern: /\b(?:\d[ -]?){12,18}\d\b/g,
    verify: (value) => luhn(value.replace(/\D/g, '')),
  },
  { kind: 'CNPJ', group: 'document', pattern: /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, verify: isValidCnpj },
  { kind: 'CPF', group: 'document', pattern: /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, verify: isValidCpf },
  {
    kind: 'PHONE',
    group: 'phone',
    pattern: /(?:\+55\s?)?\(\d{2}\)\s?9?\d{4}-?\d{4}\b|\+55\s?\d{2}\s?9?\d{4}-?\d{4}\b/g,
  },
  {
    kind: 'IP',
    group: 'ip',
    pattern:
      /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|\b[0-9a-fA-F]{0,4}(?::[0-9a-fA-F]{0,4}){2,7}\b/g,
    verify: (value) =>
      value.includes(':') ? value.split(':').length > 2 && parseIpv6(value) !== null && /[0-9a-f]/i.test(value) : true,
  },
];

export const redactGroups: readonly RedactGroup[] = ['secrets', 'email', 'ip', 'card', 'document', 'phone'];

export interface Finding {
  kind: RedactKind;
  group: RedactGroup;
  start: number;
  end: number;
  value: string;
  placeholder: string;
}

export interface RedactResult {
  text: string;
  findings: Finding[];
  /** Placeholder → original value, so the person can reverse the redaction locally. */
  mapping: [string, string][];
}

export function redact(input: string, groups: ReadonlySet<RedactGroup> = new Set(redactGroups)): RedactResult {
  const candidates: Omit<Finding, 'placeholder'>[] = [];

  for (const detector of DETECTORS) {
    if (!groups.has(detector.group)) {
      continue;
    }

    for (const match of input.matchAll(detector.pattern)) {
      const index = detector.group_index ?? 0;
      const value = match[index] ?? '';
      const start = match.index + (index === 0 ? 0 : match[0].indexOf(value, (match[1] ?? '').length));

      if (value && (!detector.verify || detector.verify(value))) {
        candidates.push({ kind: detector.kind, group: detector.group, start, end: start + value.length, value });
      }
    }
  }

  // Earlier detectors win on overlaps (they are more specific); then left to right.
  const accepted: Omit<Finding, 'placeholder'>[] = [];

  for (const candidate of candidates) {
    if (!accepted.some((other) => candidate.start < other.end && other.start < candidate.end)) {
      accepted.push(candidate);
    }
  }
  accepted.sort((a, b) => a.start - b.start);

  const placeholders = new Map<string, string>();
  const counters = new Map<RedactKind, number>();
  const findings: Finding[] = accepted.map((finding) => {
    const key = `${finding.kind}\u0000${finding.value}`;
    let placeholder = placeholders.get(key);

    if (!placeholder) {
      const next = (counters.get(finding.kind) ?? 0) + 1;

      counters.set(finding.kind, next);
      placeholder = `[${finding.kind}_${String(next)}]`;
      placeholders.set(key, placeholder);
    }

    return { ...finding, placeholder };
  });

  let text = '';
  let last = 0;

  for (const finding of findings) {
    text += input.slice(last, finding.start) + finding.placeholder;
    last = finding.end;
  }

  text += input.slice(last);

  const mapping = [...new Map(findings.map((finding) => [finding.placeholder, finding.value])).entries()];

  return { text, findings, mapping };
}
