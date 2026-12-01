import { analyzeCsp } from '_features/Tools/Developer/csp';
import { redact, redactGroups, type RedactGroup } from '_features/Tools/Developer/redact';
import { analyzeDkim, analyzeDmarc, analyzeSpf } from '_features/Tools/EmailAuth/emailAuth';
import {
  computeHash,
  encodeDigest,
  hashAlgorithms,
  type DigestEncoding,
  type HashAlgorithm,
} from '_features/Tools/HashGenerator/hash';
import { decodeJwt, tokenStatus } from '_features/Tools/JwtDecoder/jwt';
import { verifyJwt, type VerifyFailure } from '_features/Tools/JwtDecoder/verify';
import { cleanText, findSpecialChars, hiddenTagText } from '_features/Tools/Strings/invisible';

import { AgentToolError, AgentToolGroup, defineAgentTool, type AgentTool } from '../contract';
import { anyOut, choice, flag, input, list, output, short, stringOut, text } from '../schema';

const local = { group: AgentToolGroup.Security, runtime: 'local' } as const;
const pure = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

const findingsOut = anyOut(
  'Findings: { code, level (ok|info|warn|fail), params }. `code` is a stable snake_case identifier of the issue.',
);

const jwtTool = defineAgentTool<
  { token: string; at?: string },
  {
    header: Record<string, unknown>;
    payload: unknown;
    status: string;
    time_claims: { claim: string; seconds: number; iso: string }[];
    signature_verified: false;
  }
>({
  ...local,
  name: 'jwt_decode',
  title: 'Decode a JWT',
  description:
    'Decodes the header and payload of a JWS compact token (a "Bearer " prefix is accepted) and reports exp/nbf/iat as ISO dates plus whether the token is valid, expired or not yet valid at a moment. The signature is NOT verified by this tool: never use this result to trust a token. Use jwt_verify for that.',
  webToolId: 'jwt-decoder',
  inputSchema: input(
    {
      token: text('The JWT (header.payload.signature).', { maxLength: 100_000 }),
      at: short('Moment for the exp/nbf check, ISO 8601. Defaults to now.', { format: 'date-time', maxLength: 40 }),
    },
    ['token'],
  ),
  outputSchema: output({
    header: anyOut('Decoded JOSE header.'),
    payload: anyOut('Decoded claims.'),
    status: { type: 'string', enum: ['valid', 'expired', 'notYetValid'], description: 'Time validity only.' },
    time_claims: anyOut('exp, nbf and iat as { claim, seconds, iso }.'),
    signature_verified: { type: 'boolean', description: 'Always false: use jwt_verify with the issuer key.' },
  }),
  annotations: { ...pure, idempotentHint: false },
  examples: [{ summary: 'Inspect an access token', input: { token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln' } }],
  run: ({ token, at }) => {
    const decoded = decodeJwt(token);
    const now = at === undefined ? Date.now() : Date.parse(at);

    if (Number.isNaN(now)) {
      throw new AgentToolError('`at` is not a valid date.', 'Use ISO 8601, e.g. 2026-11-29T12:00:00Z, or omit it.');
    }
    if (!decoded.ok) {
      throw new AgentToolError(
        decoded.reason === 'format'
          ? 'Not a JWT: expected three dot-separated parts.'
          : `The ${decoded.reason} is not Base64URL-encoded JSON.`,
        'Pass the compact token itself; for other encodings try decode_layers.',
      );
    }

    return {
      header: decoded.header,
      payload: decoded.payload,
      status: tokenStatus(decoded.timeClaims, now),
      time_claims: decoded.timeClaims.map((claim) => ({ ...claim, iso: new Date(claim.seconds * 1000).toISOString() })),
      signature_verified: false,
    };
  },
});

const verifyHints: Record<VerifyFailure, [string, string]> = {
  format: ['Not a JWT: expected three dot-separated parts.', 'Pass the compact token itself.'],
  none: [
    'The token is unsigned (alg none): there is nothing to verify.',
    'Treat it as forged unless an unsigned token is expected.',
  ],
  unsupported: ['The token algorithm is not supported.', 'Supported: HS, RS, PS and ES with 256, 384 or 512 bits.'],
  noKey: ['No key was given.', 'Pass the shared secret, a PEM public key, a JWK or a JWK Set.'],
  key: [
    'The key could not be read or does not fit the algorithm.',
    'For RS, PS and ES use a PEM public key ("BEGIN PUBLIC KEY") or a JWK; for HS use the secret text.',
  ],
  keyMismatch: [
    'The key type does not fit the token algorithm.',
    'A public key is never accepted as an HMAC secret (algorithm confusion).',
  ],
  kid: ['No key in the JWK Set matches the token kid.', 'Fetch the issuer JWKS again or pass the single matching JWK.'],
  unavailable: ['Web Crypto is not available here.', 'Run it in Node 20+ or a secure browser context.'],
};

const jwtVerifyTool = defineAgentTool<
  { token: string; key: string },
  { valid: boolean; algorithm: string; checked: 'signature' }
>({
  ...local,
  name: 'jwt_verify',
  title: 'Verify a JWT signature',
  description:
    'Verifies the signature of a JWS compact token (HS256/384/512 with a shared secret; RS, PS and ES 256/384/512 with a PEM public key, a JWK or a JWK Set chosen by kid). Reports only whether the signature is valid; it does not check exp, nbf, issuer or audience (use jwt_decode for the time claims). The algorithm comes from the token but must fit the key type. Only pass public keys or test secrets: anything given to an agent is visible to its model provider.',
  webToolId: 'jwt-decoder',
  inputSchema: input(
    {
      token: text('The JWT (header.payload.signature).', { maxLength: 100_000 }),
      key: text('Shared secret (HS*), PEM public key ("BEGIN PUBLIC KEY"), JWK or JWK Set (JSON).', {
        maxLength: 20_000,
      }),
    },
    ['token', 'key'],
  ),
  outputSchema: output({
    valid: { type: 'boolean', description: 'The signature matches the token and the key.' },
    algorithm: stringOut('The alg of the token header.'),
    checked: { type: 'string', enum: ['signature'], description: 'Only the signature was checked, not the claims.' },
  }),
  annotations: pure,
  examples: [
    {
      summary: 'Check an HS256 token against a test secret',
      input: { token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln', key: 'test-secret' },
    },
  ],
  run: async ({ token, key }) => {
    const result = await verifyJwt(token, key);

    if (!result.ok) {
      const [message, hint] = verifyHints[result.reason];

      throw new AgentToolError(message, hint);
    }

    return { valid: result.valid, algorithm: result.alg, checked: 'signature' };
  },
});

const hashTool = defineAgentTool<
  { text: string; algorithm: HashAlgorithm; encoding: DigestEncoding; hmac_key?: string },
  { digest: string; algorithm: string; hmac: boolean }
>({
  ...local,
  name: 'hash_text',
  title: 'Hash or HMAC text',
  description:
    'Computes the MD5, SHA-1, SHA-256, SHA-384 or SHA-512 digest of UTF-8 text, or its HMAC when hmac_key is given (HMAC-MD5 is not offered). Use it to compute checksums or reproduce webhook signatures. Not for password storage.',
  webToolId: 'hash-generator',
  inputSchema: input(
    {
      text: { type: 'string', description: 'UTF-8 text to hash (may be empty).', maxLength: 1_000_000 },
      algorithm: choice(hashAlgorithms, 'Digest algorithm.', 'SHA-256'),
      encoding: choice(['hex', 'HEX', 'base64'] as const, 'Output encoding.', 'hex'),
      hmac_key: short('Secret key (UTF-8) to compute an HMAC instead of a plain digest.', { maxLength: 4096 }),
    },
    ['text'],
  ),
  outputSchema: output({
    digest: stringOut('The encoded digest.'),
    algorithm: stringOut('Algorithm used.'),
    hmac: { type: 'boolean', description: 'An HMAC was computed.' },
  }),
  annotations: pure,
  examples: [{ summary: 'GitHub-style webhook signature', input: { text: '{"ok":true}', hmac_key: 'secret' } }],
  run: async ({ text: value, algorithm, encoding, hmac_key }) => {
    const encoder = new TextEncoder();
    const digest = await computeHash(
      algorithm,
      encoder.encode(value),
      hmac_key === undefined ? undefined : encoder.encode(hmac_key),
    );

    if (!digest) {
      throw new AgentToolError('HMAC-MD5 is not offered.', 'Use SHA-256 (or another SHA) for an HMAC.');
    }

    return { digest: encodeDigest(digest, encoding), algorithm, hmac: hmac_key !== undefined };
  },
});

const redactTool = defineAgentTool<
  { text: string; groups: RedactGroup[]; include_mapping: boolean },
  {
    text: string;
    count: number;
    findings: { kind: string; group: string; placeholder: string }[];
    mapping?: [string, string][];
  }
>({
  ...local,
  name: 'redact_sensitive_data',
  title: 'Redact sensitive data',
  description:
    'Replaces secrets (API keys, tokens, passwords in URLs and assignments, private keys), e-mails, IP addresses, card numbers, CPF/CNPJ and phone numbers with stable placeholders such as [EMAIL_1]. Run it before sharing logs, stack traces or configs outside the machine. Findings never include the original values unless include_mapping is true.',
  webToolId: 'redactor',
  inputSchema: input(
    {
      text: text('Text to redact.'),
      groups: {
        ...list(choice(redactGroups, 'Group.'), 'Kinds of data to redact.', redactGroups.length),
        uniqueItems: true,
        default: [...redactGroups],
      },
      include_mapping: flag(
        'Also return placeholder → original pairs, to reverse the redaction locally. Keep false when the output leaves the machine.',
      ),
    },
    ['text'],
  ),
  outputSchema: output(
    {
      text: stringOut('The redacted text.'),
      count: { type: 'integer', description: 'Number of replacements.' },
      findings: anyOut('{ kind, group, placeholder } for each replacement.'),
      mapping: anyOut('[placeholder, original] pairs, only when include_mapping is true.'),
    },
    ['text', 'count', 'findings'],
  ),
  annotations: pure,
  examples: [
    {
      summary: 'Clean a log line',
      input: { text: 'user ana@example.com from 203.0.113.7 token=sk_live_abc123def456' },
    },
  ],
  run: ({ text: value, groups, include_mapping }) => {
    const result = redact(value, new Set(groups));

    return {
      text: result.text,
      count: result.findings.length,
      findings: result.findings.map(({ kind, group, placeholder }) => ({ kind, group, placeholder })),
      ...(include_mapping ? { mapping: result.mapping } : {}),
    };
  },
});

const cspTool = defineAgentTool<{ policy: string }, { directives: Record<string, string[]>; findings: unknown[] }>({
  ...local,
  name: 'csp_analyze',
  title: 'Analyze a Content-Security-Policy',
  description:
    "Parses a Content-Security-Policy header value (the header name is optional) and reports weaknesses: missing default-src, 'unsafe-inline' without nonce or hash, 'unsafe-eval', wildcards, missing object-src/base-uri/frame-ancestors and more.",
  webToolId: 'csp-analyzer',
  inputSchema: input({ policy: text('The policy.', { maxLength: 20_000 }) }, ['policy']),
  outputSchema: output({ directives: anyOut('Directive → sources.'), findings: findingsOut }),
  annotations: pure,
  examples: [
    { summary: 'A permissive policy', input: { policy: "default-src 'self'; script-src 'self' 'unsafe-inline'" } },
  ],
  run: ({ policy }) => {
    const analysis = analyzeCsp(policy);

    if (!analysis) {
      throw new AgentToolError('The policy is empty.', 'Pass the header value, e.g. "default-src \'self\'".');
    }

    return { directives: Object.fromEntries(analysis.directives), findings: analysis.findings };
  },
});

const emailAuthTool = defineAgentTool<
  { kind: 'spf' | 'dmarc' | 'dkim'; txt_records: string[] },
  { record: string | null; findings: unknown[] }
>({
  ...local,
  name: 'email_auth_analyze',
  title: 'Analyze SPF, DMARC or DKIM records',
  description:
    'Explains SPF, DMARC or DKIM TXT records and flags problems (no record, several records, +all or ?all, too many DNS lookups, p=none, missing rua, revoked or weak DKIM keys). It does not query DNS: pass the TXT values of the domain (SPF), _dmarc.<domain> (DMARC) or <selector>._domainkey.<domain> (DKIM), e.g. from dns_lookup.',
  webToolId: 'email-auth-check',
  inputSchema: input(
    {
      kind: choice(['spf', 'dmarc', 'dkim'] as const, 'Which record family the TXT values belong to.'),
      txt_records: list(
        { type: 'string', maxLength: 10_000 },
        'Every TXT value at that name, unquoted or quoted.',
        50,
        0,
      ),
    },
    ['kind', 'txt_records'],
  ),
  outputSchema: output({
    record: { type: ['string', 'null'], description: 'The record that was analyzed, or null when none was found.' },
    findings: findingsOut,
  }),
  annotations: pure,
  examples: [
    { summary: 'SPF of a domain', input: { kind: 'spf', txt_records: ['v=spf1 include:_spf.google.com ~all'] } },
  ],
  run: ({ kind, txt_records }) => {
    const analysis = (kind === 'spf' ? analyzeSpf : kind === 'dmarc' ? analyzeDmarc : analyzeDkim)(txt_records);

    return { record: analysis.record ?? null, findings: analysis.findings };
  },
});

const invisibleTool = defineAgentTool<
  { text: string; clean_homoglyphs: boolean },
  {
    count: number;
    findings: { index: number; code_point: string; name: string; category: string; looks_like?: string }[];
    cleaned: string;
  }
>({
  ...local,
  name: 'invisible_characters_find',
  title: 'Find invisible and look-alike characters',
  description:
    'Finds zero-width characters, unusual spaces, bidirectional controls (Trojan Source), control characters, Cyrillic/Greek letters that look Latin and Unicode tag characters (invisible ASCII, "ASCII smuggling", decoded in hidden_text), and returns a cleaned copy. Use it when code, identifiers or prompts behave oddly or may hide content.',
  webToolId: 'invisible-characters',
  inputSchema: input(
    { text: text('Text to inspect.'), clean_homoglyphs: flag('Also replace look-alike letters in the cleaned copy.') },
    ['text'],
  ),
  outputSchema: output({
    count: { type: 'integer', description: 'Characters found.' },
    findings: anyOut('{ index (UTF-16 offset), code_point (U+XXXX), name, category, looks_like }, at most 500.'),
    cleaned: stringOut('The text without them.'),
    hidden_text: anyOut('ASCII text hidden in Unicode tag characters, one string per run (empty when none).'),
  }),
  annotations: pure,
  examples: [{ summary: 'Hidden zero-width space', input: { text: 'admin​' } }],
  run: ({ text: value, clean_homoglyphs }) => {
    const found = findSpecialChars(value);

    return {
      count: found.length,
      findings: found.slice(0, 500).map((item) => ({
        index: item.index,
        code_point: `U+${item.codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
        name: item.name,
        category: item.category,
        ...(item.looksLike ? { looks_like: item.looksLike } : {}),
      })),
      cleaned: cleanText(value, { homoglyphs: clean_homoglyphs }),
      hidden_text: hiddenTagText(value),
    };
  },
});

export const securityTools: readonly AgentTool[] = [
  jwtTool,
  jwtVerifyTool,
  hashTool,
  redactTool,
  cspTool,
  emailAuthTool,
  invisibleTool,
];
