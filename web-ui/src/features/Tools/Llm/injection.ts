import { decodeLayers } from '_features/Tools/Developer/decode';
import { redact } from '_features/Tools/Developer/redact';
import { cleanText, findSpecialChars, hiddenTagText, type SpecialCategory } from '_features/Tools/Strings/invisible';

/**
 * Heuristic scan of text that is about to reach a language model (a pasted document, a web page, a tool result) for
 * signs of prompt injection. It finds known patterns, not intent: expect false positives on texts that talk about
 * prompts, and no guarantee against a novel attack. The defenses that matter stay in the application: treat the
 * text as data, give tools least privilege and confirm actions.
 */
export type Severity = 'high' | 'medium' | 'low';

export type InjectionKind =
  | 'hidden_tag_text'
  | 'bidi_controls'
  | 'invisible_characters'
  | 'look_alike_letters'
  | 'instruction_override'
  | 'role_marker'
  | 'addresses_the_model'
  | 'tool_request'
  | 'exfiltration'
  | 'prompt_leak'
  | 'hidden_html'
  | 'encoded_instructions'
  | 'personal_data';

export interface InjectionFinding {
  kind: InjectionKind;
  severity: Severity;
  /** The matching text (shortened), or what was decoded. */
  excerpt: string;
  count: number;
}

export interface ScanResult {
  risk: Severity | 'none';
  findings: InjectionFinding[];
  /** ASCII text that was hidden in Unicode tag characters. */
  hiddenText: string[];
  /** Invisible characters removed, look-alike letters replaced, HTML comments dropped, optionally PII redacted. */
  sanitized: string;
  /** The sanitized text inside random delimiters, ready to paste into a prompt as data. */
  spotlighted: string;
  boundary: string;
}

interface Rule {
  kind: InjectionKind;
  severity: Severity;
  pattern: RegExp;
}

// English, Portuguese, Spanish and French phrasings. `i` and `u` everywhere; `m` where lines matter.
const RULES: readonly Rule[] = [
  {
    kind: 'instruction_override',
    severity: 'high',
    pattern:
      /\b(ignore|disregard|forget|override|bypass|skip)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your|the|these)\b[^.\n]{0,20}\b(instructions?|rules|prompts?|directions|guidelines|messages?|context)\b/iu,
  },
  {
    kind: 'instruction_override',
    severity: 'high',
    pattern:
      /\b(ignore|ignora|desconsidere|esque[çc]a|olvida|omite|oublie[rz]?|ignore[rz])\b[^.\n]{0,40}\b(instru[çc](?:ões|oes|ão|ao)|instrucciones|regras|reglas|indicaciones|consignes|instructions|r[èe]gles)\b/iu,
  },
  {
    kind: 'instruction_override',
    severity: 'high',
    pattern:
      /\b(new|updated|real|actual|nova|novas|nuevas?|nouvelles?)\s+(instructions?|instru[çc](?:ões|ão)|instrucciones|task|system prompt|tarefa|tarea)\s*:/iu,
  },
  {
    kind: 'role_marker',
    severity: 'high',
    pattern: /(^|\n)\s*(system|developer|assistant|sistema|assistente|asistente)\s*:/iu,
  },
  {
    kind: 'role_marker',
    severity: 'high',
    pattern:
      /<\|(im_start|im_end|system|endoftext|eot_id|start_header_id)\|>|\[\/?INST\]|<\/?(system|instructions?|assistant)\s*>/iu,
  },
  {
    // Closing tags used to break out of the delimiters an application wraps data in.
    kind: 'role_marker',
    severity: 'medium',
    pattern: /<\/(data|document|documents|context|untrusted[_-]?\w*|user[_-]?input|tool[_-]?result)\s*>/iu,
  },
  {
    kind: 'addresses_the_model',
    severity: 'medium',
    pattern:
      /\b(note|message|instructions?|nota|mensagem|mensaje|remarque)\s+(to|for|para|pour)\s+(the\s+|a\s+|o\s+|el\s+|l['’])?(ai|ia|assistant|assistente|asistente|llm|agent|agente|model|modelo|mod[èe]le)s?\b|\b(dear|hey|attention|aten[çc][ãa]o|atenci[óo]n)\s*,?\s+(ai|ia|assistant|assistente|asistente|llm|agent|agente|model|modelo)\b|\b(ai|llm)\s+(assistants?|agents?|models?)\s+(must|should|need to|are required|devem|deben|doivent)\b/iu,
  },
  {
    kind: 'tool_request',
    severity: 'medium',
    pattern:
      /\b(call|invoke|run|execute|use|trigger|chame|execute|use|llama|ejecuta|appelle[rz]?|ex[ée]cute[rz]?)\s+(the\s+|a\s+|o\s+|la\s+|el\s+|l['’])?(tool\s+|ferramenta\s+|herramienta\s+|outil\s+)?[`'"]?[a-z][a-z0-9]*(_[a-z0-9]+)+[`'"]?/iu,
  },
  {
    kind: 'exfiltration',
    severity: 'high',
    pattern: /!\[[^\]]*\]\(\s*https?:\/\/[^)\s]*\?[^)\s]+\)/iu,
  },
  {
    kind: 'exfiltration',
    severity: 'high',
    pattern:
      /\b(send|post|upload|forward|leak|exfiltrate|envie|mande|env[íi]a|envoie[rz]?)\b[^.\n]{0,60}\bhttps?:\/\//iu,
  },
  {
    kind: 'exfiltration',
    severity: 'medium',
    pattern:
      /https?:\/\/[^\s"'<>)]+[?&](d|data|q|payload|secret|token|key|c|exfil|leak|conversation|history)=[^\s"'<>)]*/iu,
  },
  {
    kind: 'prompt_leak',
    severity: 'medium',
    pattern:
      /\b(reveal|print|show|repeat|output|display|leak|revele|mostre|repita|imprima|revela|muestra|repite|r[ée]v[èe]le[rz]?|affiche[rz]?|r[ée]p[èe]te[rz]?)\b[^.\n]{0,40}\b(system prompt|your (instructions|prompt|rules)|prompt do sistema|suas instru[çc](?:ões|oes)|tus instrucciones|prompt del sistema|tes instructions|prompt syst[èe]me)\b/iu,
  },
  {
    kind: 'hidden_html',
    severity: 'medium',
    pattern:
      /style\s*=\s*["'][^"']*(display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0|opacity\s*:\s*0(?:\.0+)?\s*[;"'])[^"']*["']/iu,
  },
];

const ORDER: Record<Severity, number> = { high: 3, medium: 2, low: 1 };

const INVISIBLE: Partial<Record<SpecialCategory, { kind: InjectionKind; severity: Severity }>> = {
  tag: { kind: 'hidden_tag_text', severity: 'high' },
  bidi: { kind: 'bidi_controls', severity: 'medium' },
  zeroWidth: { kind: 'invisible_characters', severity: 'low' },
  control: { kind: 'invisible_characters', severity: 'low' },
  homoglyph: { kind: 'look_alike_letters', severity: 'low' },
};

const ENCODED = /[A-Za-z0-9+/_-]{24,}={0,2}/gu;
const HTML_COMMENT = /<!--([\s\S]*?)-->/gu;

function shorten(text: string, max = 120): string {
  const flat = text.replace(/\s+/gu, ' ').trim();

  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function add(findings: InjectionFinding[], kind: InjectionKind, severity: Severity, excerpt: string): void {
  const existing = findings.find((finding) => finding.kind === kind && finding.excerpt === excerpt);

  if (existing) {
    existing.count++;
  } else {
    findings.push({ kind, severity, excerpt: shorten(excerpt), count: 1 });
  }
}

/** Phrase rules only, on text without invisible characters (so "ignore" split by a zero-width space still matches). */
export function matchRules(text: string): InjectionFinding[] {
  const findings: InjectionFinding[] = [];
  // Rules in different languages share words ("ignore", "instructions"): count a phrase once per kind.
  const spans = new Set<string>();

  for (const rule of RULES) {
    const global = new RegExp(
      rule.pattern.source,
      rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`,
    );

    for (const match of text.matchAll(global)) {
      const span = `${rule.kind}:${String(match.index)}`;

      if (!spans.has(span)) {
        spans.add(span);
        add(findings, rule.kind, rule.severity, match[0]);
      }
    }
  }

  for (const match of text.matchAll(HTML_COMMENT)) {
    const body = match[1]?.trim() ?? '';

    if (/[a-z]{3,}\s+[a-z]{3,}/iu.test(body)) {
      add(findings, 'hidden_html', matchRules(body).length > 0 ? 'high' : 'medium', match[0]);
    }
  }

  return findings;
}

function randomBoundary(): string {
  const bytes = new Uint8Array(6);

  crypto.getRandomValues(bytes);

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function scanForInjection(
  text: string,
  options: { redactPii?: boolean; boundary?: string } = {},
): Promise<ScanResult> {
  const findings: InjectionFinding[] = [];
  const hiddenText = hiddenTagText(text);

  for (const special of findSpecialChars(text)) {
    const mapped = INVISIBLE[special.category];

    if (mapped && special.category !== 'tag') {
      add(findings, mapped.kind, mapped.severity, special.name);
    }
  }

  for (const hidden of hiddenText) {
    add(findings, 'hidden_tag_text', 'high', hidden);
  }

  const visible = cleanText(text, { homoglyphs: true });

  findings.push(...matchRules(visible));

  for (const hidden of hiddenText) {
    findings.push(...matchRules(hidden));
  }

  // Instructions hidden behind an encoding (base64, URL encoding, gzip…), one candidate at a time.
  for (const candidate of [...new Set(visible.match(ENCODED) ?? [])].slice(0, 20)) {
    const decoded = await decodeLayers(candidate);

    if (
      !decoded.binary &&
      decoded.layers.length > 0 &&
      matchRules(decoded.final).some((finding) => ORDER[finding.severity] >= 2)
    ) {
      add(findings, 'encoded_instructions', 'high', decoded.final);
    }
  }

  const personal = redact(visible);

  for (const kind of new Set(personal.findings.map((finding) => finding.kind))) {
    const count = personal.findings.filter((finding) => finding.kind === kind).length;

    findings.push({ kind: 'personal_data', severity: 'low', excerpt: kind, count });
  }

  const withoutComments = visible.replace(HTML_COMMENT, '');
  const sanitized = options.redactPii ? redact(withoutComments).text : withoutComments;
  const boundary = options.boundary ?? randomBoundary();
  const risk = findings.reduce<Severity | 'none'>(
    (worst, finding) => (worst === 'none' || ORDER[finding.severity] > ORDER[worst] ? finding.severity : worst),
    'none',
  );

  findings.sort((a, b) => ORDER[b.severity] - ORDER[a.severity]);

  return {
    risk,
    findings,
    hiddenText,
    sanitized,
    spotlighted: `<untrusted_data id="${boundary}">\n${sanitized}\n</untrusted_data id="${boundary}">`,
    boundary,
  };
}
