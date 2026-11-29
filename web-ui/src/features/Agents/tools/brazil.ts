import { parseIsoDate, toIsoDate } from '_features/Tools/Dates/dates';
import { addBusinessDays, brazilianHolidays, businessDaysBetween } from '_features/Tools/Dates/holidays';
import { generateCep } from '_features/Tools/Documents/cep';
import { generateCnh, isValidCnh } from '_features/Tools/Documents/cnh';
import { formatCnpj, generateCnpj, isValidCnpj } from '_features/Tools/Documents/cnpj';
import { formatCpf, generateCpf, isValidCpf } from '_features/Tools/Documents/cpf';
import {
  buildPix,
  generateAccessKey,
  generateBoleto,
  generateCns,
  isValidCns,
  parseAccessKey,
  parseBoleto,
  parsePix,
} from '_features/Tools/Documents/payments';
import { formatPis, generatePis, isValidPis } from '_features/Tools/Documents/pis';
import { generateRenavam, isValidRenavam } from '_features/Tools/Documents/renavam';
import { formatVoterId, generateVoterId, isValidVoterId } from '_features/Tools/Documents/voterId';

import { AgentToolError, AgentToolGroup, defineAgentTool, type AgentTool } from '../contract';
import { anyOut, choice, flag, input, integer, isoDate, list, output, short, stringOut } from '../schema';

const local = { group: AgentToolGroup.Brazil, runtime: 'local' } as const;
const pure = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

const ufs = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

const digits = (value: string): string => value.replace(/\D/g, '');

interface DocumentKind {
  validate: (value: string) => boolean;
  /** Canonical display form of a valid value. */
  format?: (value: string) => string;
}

const documents = {
  cpf: { validate: isValidCpf, format: (value) => formatCpf(digits(value)) },
  cnpj: { validate: isValidCnpj, format: formatCnpj },
  pis: { validate: isValidPis, format: (value) => formatPis(digits(value)) },
  cnh: { validate: isValidCnh },
  renavam: { validate: isValidRenavam },
  voter_id: { validate: isValidVoterId, format: formatVoterId },
  cns: { validate: isValidCns },
} satisfies Record<string, DocumentKind>;

type DocumentName = keyof typeof documents;
const documentNames = Object.keys(documents) as DocumentName[];

const validateTool = defineAgentTool<
  { kind: DocumentName; values: string[] },
  { results: { value: string; valid: boolean; formatted?: string }[]; valid: number; invalid: number }
>({
  ...local,
  name: 'br_document_validate',
  title: 'Validate Brazilian documents',
  description:
    'Checks the check digits of Brazilian identifiers: CPF, CNPJ (numeric and the 2026 alphanumeric format), PIS/PASEP/NIS, CNH, RENAVAM, voter id (título de eleitor) and CNS (SUS card). Punctuation is ignored. A valid result means the number is well-formed, not that it exists or is active (use cnpj_lookup for a CNPJ record).',
  webToolId: 'cpf-validator',
  inputSchema: input(
    {
      kind: choice(documentNames, 'Document type.'),
      values: list({ type: 'string', maxLength: 40 }, 'Values to check.', 1000),
    },
    ['kind', 'values'],
  ),
  outputSchema: output({
    results: anyOut('{ value, valid, formatted } per value, in order.'),
    valid: { type: 'integer', description: 'Valid count.' },
    invalid: { type: 'integer', description: 'Invalid count.' },
  }),
  annotations: pure,
  examples: [{ summary: 'Two CPFs', input: { kind: 'cpf', values: ['529.982.247-25', '111.111.111-11'] } }],
  run: ({ kind, values }) => {
    const document: DocumentKind = documents[kind];
    const results = values.map((value) => {
      const valid = document.validate(value);

      return { value, valid, ...(valid && document.format ? { formatted: document.format(value) } : {}) };
    });
    const valid = results.filter((result) => result.valid).length;

    return { results, valid, invalid: results.length - valid };
  },
});

const generatorNames = [
  'cpf',
  'cnpj',
  'cnpj_alphanumeric',
  'pis',
  'cnh',
  'renavam',
  'voter_id',
  'cns',
  'cep',
  'nfe_access_key',
  'boleto',
] as const;
type GeneratorName = (typeof generatorNames)[number];

const generators: Record<GeneratorName, (options: { formatted: boolean; uf?: string }) => string> = {
  cpf: ({ formatted, uf }) => generateCpf({ formatted, uf }),
  cnpj: ({ formatted }) => generateCnpj({ formatted }),
  cnpj_alphanumeric: ({ formatted }) => generateCnpj({ formatted, alphanumeric: true }),
  pis: ({ formatted }) => generatePis({ formatted }),
  cnh: () => generateCnh(),
  renavam: () => generateRenavam(),
  voter_id: ({ uf }) => generateVoterId({ uf }),
  cns: () => generateCns(),
  cep: ({ formatted, uf }) => generateCep({ formatted, uf }),
  nfe_access_key: ({ uf }) => generateAccessKey({ uf }),
  boleto: () => generateBoleto(),
};

const generateTool = defineAgentTool<
  { kind: GeneratorName; count: number; formatted: boolean; uf?: string },
  { values: string[] }
>({
  ...local,
  name: 'br_document_generate',
  title: 'Generate valid Brazilian test documents',
  description:
    'Generates random numbers with valid check digits for tests and fixtures: CPF, CNPJ (numeric or alphanumeric), PIS, CNH, RENAVAM, voter id, CNS, CEP (by state range), NF-e access keys and boleto lines. They are synthetic: never use them to impersonate anyone.',
  webToolId: 'cpf-generator',
  inputSchema: input(
    {
      kind: choice(generatorNames, 'What to generate.'),
      count: integer('How many.', 1, 500, 1),
      formatted: flag('With punctuation (CPF, CNPJ, PIS, CEP).', true),
      uf: choice(ufs, 'State, where it applies (CPF fiscal region, CEP range, voter id, NF-e key).'),
    },
    ['kind'],
  ),
  outputSchema: output({ values: anyOut('The generated values.') }),
  annotations: { ...pure, idempotentHint: false },
  examples: [{ summary: 'Five CPFs from São Paulo', input: { kind: 'cpf', count: 5, uf: 'SP' } }],
  run: ({ kind, count, formatted, uf }) => ({
    values: Array.from({ length: count }, () => generators[kind]({ formatted, uf })),
  }),
});

const pixBuildTool = defineAgentTool<
  { key: string; name: string; city: string; amount?: string; txid?: string; message?: string },
  { code: string }
>({
  ...local,
  name: 'pix_build',
  title: 'Build a Pix copy-and-paste code',
  description:
    'Builds a static Pix BR Code ("copia e cola", EMV with CRC16) for a key (CPF/CNPJ, e-mail, phone +55… or random key), receiver name and city, with an optional amount, txid and message.',
  webToolId: 'pix-generator',
  inputSchema: input(
    {
      key: short('Pix key.', { minLength: 1, maxLength: 77 }),
      name: short('Receiver name (accents are removed, max 25).', { minLength: 1, maxLength: 100 }),
      city: short('Receiver city (max 15).', { minLength: 1, maxLength: 100 }),
      amount: short('Amount in BRL, e.g. "12.50" or "12,50". Omit to let the payer choose.', {
        pattern: '^\\d{1,10}([.,]\\d{1,2})?$',
        maxLength: 13,
      }),
      txid: short('Transaction id: letters and digits, max 25.', { pattern: '^[A-Za-z0-9]{1,25}$', maxLength: 25 }),
      message: short('Message to the payer.', { maxLength: 72 }),
    },
    ['key', 'name', 'city'],
  ),
  outputSchema: output({ code: stringOut('The BR Code.') }),
  annotations: pure,
  examples: [
    {
      summary: 'R$ 12,50 to an e-mail key',
      input: { key: 'ana@example.com', name: 'Ana Souza', city: 'Recife', amount: '12.50' },
    },
  ],
  run: (pix) => {
    const result = buildPix(pix);

    if (!result.ok) {
      throw new AgentToolError(
        `Invalid ${result.error}.`,
        `Fix the ${result.error} field (see its description) and call again.`,
        { code: 'invalid_input', details: [{ path: `/${result.error}`, message: 'rejected by the Pix rules' }] },
      );
    }

    return { code: result.code };
  },
});

const pixDecodeTool = defineAgentTool<{ code: string }, Record<string, unknown>>({
  ...local,
  name: 'pix_decode',
  title: 'Decode a Pix code',
  description:
    'Decodes a Pix BR Code into key, receiver, city, amount, txid, message and the raw TLV fields, and verifies its CRC16. A dynamic code carries a URL instead of a key.',
  webToolId: 'pix-decoder',
  inputSchema: input({ code: short('The BR Code.', { minLength: 10, maxLength: 1000 }) }, ['code']),
  outputSchema: output({
    crc_valid: { type: 'boolean', description: 'The checksum matches.' },
    dynamic: { type: 'boolean', description: 'Dynamic (URL) code.' },
    fields: anyOut('Raw TLV tree.'),
  }),
  annotations: pure,
  examples: [
    {
      summary: 'Decode a copied code',
      input: {
        code: '00020126330014br.gov.bcb.pix011152998224725520400005303986540510.005802BR5909ANA SOUZA6006RECIFE62070503***6304622B',
      },
    },
  ],
  run: ({ code }) => {
    const info = parsePix(code);

    if (!info) {
      throw new AgentToolError('Not a BR Code.', 'Pass the full copy-and-paste text, starting with 000201.');
    }

    const { crcValid, ...rest } = info;

    return { crc_valid: crcValid, ...rest };
  },
});

const boletoTool = defineAgentTool<{ line: string }, Record<string, unknown>>({
  ...local,
  name: 'boleto_parse',
  title: 'Validate and read a boleto',
  description:
    'Validates a bank boleto (47 digits) or utility/tax bill (48 digits) typed line or 44-digit barcode, and extracts the bank, amount, due date (both due-date factor bases) and barcode.',
  webToolId: 'boleto-validator',
  inputSchema: input(
    { line: short('Typed line (linha digitável) or barcode; punctuation ignored.', { minLength: 44, maxLength: 80 }) },
    ['line'],
  ),
  outputSchema: output({
    kind: { type: 'string', enum: ['bank', 'utility'], description: 'Boleto type.' },
    barcode: stringOut('44-digit barcode.'),
  }),
  annotations: { ...pure, idempotentHint: false },
  examples: [
    { summary: 'Check a typed line', input: { line: '00191.42090 19318.255874 26768.287000 1 24050000258270' } },
  ],
  run: ({ line }) => {
    const info = parseBoleto(line);

    if (!info) {
      throw new AgentToolError(
        'Invalid boleto: wrong length or check digit.',
        'Copy the whole typed line again; one wrong digit invalidates it.',
      );
    }

    return {
      ...info,
      ...(info.dueDate ? { dueDate: toIsoDate(info.dueDate) } : {}),
      ...(info.cents === undefined ? {} : { amount: (info.cents / 100).toFixed(2) }),
    };
  },
});

const accessKeyTool = defineAgentTool<{ key: string }, Record<string, unknown>>({
  ...local,
  name: 'nfe_key_parse',
  title: 'Validate an NF-e/CT-e access key',
  description:
    'Validates the check digit of a 44-character NF-e, NFC-e, CT-e or MDF-e access key and extracts state, year/month, issuer CNPJ (and whether it is valid), model, series, number and emission type.',
  webToolId: 'nfe-access-key-validator',
  inputSchema: input({ key: short('The access key; spaces ignored.', { minLength: 44, maxLength: 60 }) }, ['key']),
  outputSchema: output({
    uf: stringOut('State code.'),
    cnpj: stringOut('Issuer CNPJ.'),
    model: stringOut('55 NF-e, 65 NFC-e, 57 CT-e, 58 MDF-e.'),
  }),
  annotations: pure,
  examples: [{ summary: 'Read a key', input: { key: '35261193509466000106550053902783271530151901' } }],
  run: ({ key }) => {
    const info = parseAccessKey(key);

    if (!info) {
      throw new AgentToolError('Invalid access key: wrong length or check digit.', 'Copy all 44 characters again.');
    }

    return { ...info };
  },
});

const businessDaysTool = defineAgentTool<
  { operation: 'between' | 'add'; start: string; end?: string; days?: number; include_optional: boolean },
  Record<string, unknown>
>({
  ...local,
  name: 'br_business_days',
  title: 'Brazilian business days',
  description:
    'Counts business days between two dates (start excluded, end included) or adds/subtracts business days to a date, skipping weekends and Brazilian national holidays (Carnival and Corpus Christi only when include_optional is true). State and city holidays are not included.',
  webToolId: 'business-days',
  inputSchema: input(
    {
      operation: choice(['between', 'add'] as const, 'Count between dates, or add days.'),
      start: isoDate('Start date'),
      end: isoDate('End date (operation=between)'),
      days: integer('Business days to add, negative to subtract (operation=add).', -10_000, 10_000),
      include_optional: flag('Treat optional points (Carnival, Corpus Christi…) as days off.'),
    },
    ['operation', 'start'],
  ),
  outputSchema: output(
    { business_days: { type: 'integer', description: 'Count (between).' }, date: stringOut('Resulting date (add).') },
    [],
  ),
  annotations: pure,
  examples: [
    { summary: 'Deadline of 10 business days', input: { operation: 'add', start: '2026-12-18', days: 10 } },
    { summary: 'Count in April', input: { operation: 'between', start: '2026-04-01', end: '2026-04-30' } },
  ],
  run: ({ operation, start, end, days, include_optional }) => {
    const from = parseIsoDate(start);

    if (!from) {
      throw new AgentToolError('start is not a valid date.', 'Use YYYY-MM-DD.');
    }
    if (operation === 'add') {
      if (days === undefined) {
        throw new AgentToolError('days is required to add business days.', 'Pass days (negative to subtract).', {
          code: 'invalid_input',
          details: [{ path: '/days', message: 'is required when operation=add' }],
        });
      }

      return { date: toIsoDate(addBusinessDays(from, days, include_optional)) };
    }

    const to = end === undefined ? null : parseIsoDate(end);

    if (!to) {
      throw new AgentToolError('end is required and must be a valid date.', 'Pass end as YYYY-MM-DD.', {
        code: 'invalid_input',
        details: [{ path: '/end', message: 'is required when operation=between' }],
      });
    }

    return { business_days: businessDaysBetween(from, to, include_optional) };
  },
});

const holidaysTool = defineAgentTool<
  { year: number },
  { year: number; holidays: { date: string; id: string; optional: boolean }[] }
>({
  ...local,
  name: 'br_holidays',
  title: 'Brazilian national holidays',
  description:
    'Lists Brazilian national holidays and optional points of a year, including the Easter-based ones (Carnival, Good Friday, Corpus Christi). ids are stable English identifiers (e.g. tiradentes, blackConsciousness).',
  webToolId: 'brazilian-holidays',
  inputSchema: input({ year: integer('Year.', 1900, 2200) }, ['year']),
  outputSchema: output({
    year: { type: 'integer', description: 'Year.' },
    holidays: anyOut('{ date, id, optional }, sorted by date.'),
  }),
  annotations: pure,
  examples: [{ summary: 'Holidays of 2027', input: { year: 2027 } }],
  run: ({ year }) => ({ year, holidays: brazilianHolidays(year) }),
});

export const brazilTools: readonly AgentTool[] = [
  validateTool,
  generateTool,
  pixBuildTool,
  pixDecodeTool,
  boletoTool,
  accessKeyTool,
  businessDaysTool,
  holidaysTool,
];
