import { randomDigits } from '_features/Tools/Kit/random';

import { isValidCnpj } from './cnpj';
import { ufCodes } from './ufs';

/* ------------------------------------------------------------------ Pix (BR Code, EMV QRCPS-MPM) */

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as required by the BR Code. */
export function crc16(text: string): string {
  let crc = 0xffff;

  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (id: string, value: string): string => `${id}${String(value.length).padStart(2, '0')}${value}`;

const asciiUpper = (value: string, max: number): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, max);

export interface PixInput {
  key: string;
  name: string;
  city: string;
  /** Decimal amount with up to 2 places; empty for "payer chooses". */
  amount?: string;
  txid?: string;
  message?: string;
}

export type PixResult =
  { ok: true; code: string } | { ok: false; error: 'key' | 'name' | 'city' | 'amount' | 'txid' | 'size' };

/** Builds a static Pix "copia e cola" payload. */
export function buildPix(input: PixInput): PixResult {
  const key = input.key.trim();
  const name = asciiUpper(input.name, 25);
  const city = asciiUpper(input.city, 15);
  const amount = (input.amount ?? '').trim().replace(',', '.');
  const txid = (input.txid ?? '').trim() || '***';
  const message = asciiUpper(input.message ?? '', 40);

  if (key === '' || key.length > 77) {
    return { ok: false, error: 'key' };
  }
  if (name === '') {
    return { ok: false, error: 'name' };
  }
  if (city === '') {
    return { ok: false, error: 'city' };
  }
  if (amount !== '' && !/^\d{1,10}(\.\d{1,2})?$/.test(amount)) {
    return { ok: false, error: 'amount' };
  }
  if (txid !== '***' && !/^[A-Za-z0-9]{1,25}$/.test(txid)) {
    return { ok: false, error: 'txid' };
  }

  const account = tlv('00', 'br.gov.bcb.pix') + tlv('01', key) + (message ? tlv('02', message) : '');

  if (account.length > 99) {
    return { ok: false, error: 'size' };
  }

  const body =
    tlv('00', '01') +
    tlv('26', account) +
    tlv('52', '0000') +
    tlv('53', '986') +
    (amount ? tlv('54', Number(amount).toFixed(2)) : '') +
    tlv('58', 'BR') +
    tlv('59', name) +
    tlv('60', city) +
    tlv('62', tlv('05', txid)) +
    '6304';

  return { ok: true, code: body + crc16(body) };
}

export interface TlvNode {
  id: string;
  value: string;
  children?: TlvNode[];
}

/** Parses an EMV TLV string; returns null when lengths do not add up. */
export function parseTlv(text: string): TlvNode[] | null {
  const nodes: TlvNode[] = [];
  let index = 0;

  while (index < text.length) {
    const id = text.slice(index, index + 2);
    const lengthText = text.slice(index + 2, index + 4);

    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lengthText)) {
      return null;
    }

    const length = Number(lengthText);
    const value = text.slice(index + 4, index + 4 + length);

    if (value.length !== length) {
      return null;
    }

    nodes.push({ id, value });
    index += 4 + length;
  }

  return nodes;
}

export interface PixInfo {
  crcValid: boolean;
  dynamic: boolean;
  key?: string;
  url?: string;
  message?: string;
  name?: string;
  city?: string;
  amount?: string;
  txid?: string;
  currency?: string;
  fields: TlvNode[];
}

const nested = new Set(['26', '27', '62', '80']);

export function parsePix(code: string): PixInfo | null {
  const text = code.trim();
  const nodes = parseTlv(text);

  if (!nodes || nodes.length === 0 || nodes[0]?.id !== '00') {
    return null;
  }

  for (const node of nodes) {
    if (nested.has(node.id) || (Number(node.id) >= 26 && Number(node.id) <= 51)) {
      node.children = parseTlv(node.value) ?? undefined;
    }
  }

  const get = (id: string) => nodes.find((node) => node.id === id);
  const account = nodes.find(
    (node) =>
      node.id === '26' && node.children?.some((child) => child.id === '00' && /br\.gov\.bcb\.pix/i.test(child.value)),
  );
  const sub = (parent: TlvNode | undefined, id: string) => parent?.children?.find((child) => child.id === id)?.value;
  const crcNode = get('63');
  const body = text.slice(0, text.lastIndexOf('6304') + 4);

  return {
    crcValid: !!crcNode && crcNode.value.toUpperCase() === crc16(body),
    dynamic: !!sub(account, '25'),
    key: sub(account, '01'),
    url: sub(account, '25'),
    message: sub(account, '02'),
    name: get('59')?.value,
    city: get('60')?.value,
    amount: get('54')?.value,
    currency: get('53')?.value,
    txid: sub(get('62'), '05'),
    fields: nodes,
  };
}

/* ------------------------------------------------------------------ boleto */

function mod10(digits: string): number {
  let sum = 0;
  let weight = 2;

  for (let index = digits.length - 1; index >= 0; index -= 1) {
    const product = Number(digits[index]) * weight;

    sum += product > 9 ? product - 9 : product;
    weight = weight === 2 ? 1 : 2;
  }

  return (10 - (sum % 10)) % 10;
}

function mod11Bank(digits: string): number {
  let sum = 0;
  let weight = 2;

  for (let index = digits.length - 1; index >= 0; index -= 1) {
    sum += Number(digits[index]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }

  const dv = 11 - (sum % 11);

  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

function mod11Convenio(digits: string): number {
  let sum = 0;
  let weight = 2;

  for (let index = digits.length - 1; index >= 0; index -= 1) {
    sum += Number(digits[index]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }

  const remainder = sum % 11;

  return remainder === 0 || remainder === 1 ? 0 : remainder === 10 ? 1 : 11 - remainder;
}

export interface BoletoInfo {
  kind: 'bank' | 'utility';
  bank?: string;
  /** Face value in cents, when the boleto carries one. */
  cents?: number;
  dueDate?: Date;
  barcode: string;
}

const FACTOR_BASE_1 = Date.UTC(1997, 9, 7);
const FACTOR_BASE_2 = Date.UTC(2025, 1, 22);
const DAY = 86_400_000;

/** The due-date factor repeats from 1000 on 2025-02-22; pick the cycle closest to `now`. */
export function dueDateFromFactor(factor: number, now = Date.now()): Date | undefined {
  if (factor === 0) {
    return undefined;
  }

  const candidates = [FACTOR_BASE_1 + factor * DAY, ...(factor >= 1000 ? [FACTOR_BASE_2 + (factor - 1000) * DAY] : [])];
  const nearest = candidates.reduce((best, value) => (Math.abs(value - now) < Math.abs(best - now) ? value : best));

  return new Date(nearest);
}

/** Validates a boleto "linha digitável" (47 digits, bank) or (48 digits, utility/tax) and extracts its data. */
export function parseBoleto(line: string, now = Date.now()): BoletoInfo | null {
  const digits = line.replace(/[\s.-]/g, '');

  if (!/^\d+$/.test(digits)) {
    return null;
  }

  if (digits.length === 47) {
    const fields = [digits.slice(0, 10), digits.slice(10, 21), digits.slice(21, 32)];

    if (fields.some((field) => mod10(field.slice(0, -1)) !== Number(field.slice(-1)))) {
      return null;
    }

    const barcode =
      digits.slice(0, 4) +
      digits.slice(32, 33) +
      digits.slice(33, 47) +
      digits.slice(4, 9) +
      digits.slice(10, 20) +
      digits.slice(21, 31);

    if (mod11Bank(barcode.slice(0, 4) + barcode.slice(5)) !== Number(barcode[4])) {
      return null;
    }

    const cents = Number(digits.slice(37, 47));

    return {
      kind: 'bank',
      bank: digits.slice(0, 3),
      cents: cents > 0 ? cents : undefined,
      dueDate: dueDateFromFactor(Number(digits.slice(33, 37)), now),
      barcode,
    };
  }

  if (digits.length === 48 && digits.startsWith('8')) {
    const blocks = [0, 12, 24, 36].map((start) => digits.slice(start, start + 12));
    const useMod10 = digits[2] === '6' || digits[2] === '7';
    const dvOf = useMod10 ? mod10 : mod11Convenio;

    if (blocks.some((block) => dvOf(block.slice(0, 11)) !== Number(block[11]))) {
      return null;
    }

    const barcode = blocks.map((block) => block.slice(0, 11)).join('');

    if (dvOf(barcode.slice(0, 3) + barcode.slice(4)) !== Number(barcode[3])) {
      return null;
    }

    const valueDigits = digits[2] === '6' || digits[2] === '8' ? barcode.slice(4, 15) : '';
    const cents = valueDigits ? Number(valueDigits) : 0;

    return { kind: 'utility', cents: cents > 0 ? cents : undefined, barcode };
  }

  return null;
}

/* ------------------------------------------------------------------ NF-e / CT-e access key */

const keyValue = (char: string): number => char.charCodeAt(0) - 48;

export function accessKeyCheckDigit(first43: string): number {
  let weight = 2;
  let sum = 0;

  for (let index = first43.length - 1; index >= 0; index -= 1) {
    sum += keyValue(first43[index] ?? '0') * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }

  const remainder = sum % 11;

  return remainder < 2 ? 0 : 11 - remainder;
}

export const fiscalModels: Record<string, string> = {
  '55': 'NF-e',
  '65': 'NFC-e',
  '57': 'CT-e',
  '58': 'MDF-e',
  '67': 'CT-e OS',
};

export interface AccessKeyInfo {
  uf: string;
  year: string;
  month: string;
  cnpj: string;
  cnpjValid: boolean;
  model: string;
  series: number;
  number: number;
  emission: string;
}

export function parseAccessKey(value: string): AccessKeyInfo | null {
  const key = value.replace(/[\s.-]/g, '').toUpperCase();

  if (!/^[0-9A-Z]{44}$/.test(key) || String(accessKeyCheckDigit(key.slice(0, 43))) !== key[43]) {
    return null;
  }

  const uf = Object.entries(ufCodes).find(([, code]) => code === key.slice(0, 2))?.[0];
  const month = Number(key.slice(4, 6));

  if (!uf && key.slice(0, 2) !== '91') {
    return null;
  }
  if (month < 1 || month > 12) {
    return null;
  }

  return {
    uf: uf ?? 'AN',
    year: `20${key.slice(2, 4)}`,
    month: key.slice(4, 6),
    cnpj: key.slice(6, 20),
    cnpjValid: isValidCnpj(key.slice(6, 20)),
    model: key.slice(20, 22),
    series: Number(key.slice(22, 25)),
    number: Number(key.slice(25, 34)),
    emission: key.slice(34, 35),
  };
}

export function generateAccessKey(options: { uf?: string; model?: string } = {}): string {
  const code = ufCodes[options.uf ?? 'SP'] ?? '35';
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const cnpj = `${randomDigits(8).join('')}000100`;
  const rest = `${options.model ?? '55'}${String(Math.floor(Math.random() * 10)).padStart(3, '0')}${randomDigits(9).join('')}1${randomDigits(8).join('')}`;
  const base = `${code}${yymm}${cnpj}${rest}`;

  return base + String(accessKeyCheckDigit(base));
}

/* ------------------------------------------------------------------ CNS (Cartão Nacional de Saúde) */

export function isValidCns(value: string): boolean {
  const cns = value.replace(/\D/g, '');

  if (cns.length !== 15) {
    return false;
  }

  const sum = Array.from(cns).reduce((total, digit, index) => total + Number(digit) * (15 - index), 0);

  if (cns.startsWith('7') || cns.startsWith('8') || cns.startsWith('9')) {
    return sum % 11 === 0;
  }
  if (cns.startsWith('1') || cns.startsWith('2')) {
    return sum % 11 === 0;
  }

  return false;
}

export function generateCns(options: { definitive?: boolean } = {}): string {
  if (options.definitive === false) {
    for (;;) {
      const base = `${['7', '8', '9'][Math.floor(Math.random() * 3)] ?? '7'}${randomDigits(13).join('')}`;

      for (let last = 0; last < 10; last += 1) {
        const candidate = base + String(last);

        if (isValidCns(candidate)) {
          return candidate;
        }
      }
    }
  }

  for (;;) {
    const pis = `${['1', '2'][Math.floor(Math.random() * 2)] ?? '1'}${randomDigits(10).join('')}`;
    const sum = Array.from(pis).reduce((total, digit, index) => total + Number(digit) * (15 - index), 0);
    let dv = 11 - (sum % 11);

    if (dv === 11) {
      dv = 0;
    }

    const candidate = dv === 10 ? withCorrection(pis, sum) : `${pis}000${String(dv)}`;

    if (isValidCns(candidate)) {
      return candidate;
    }
  }
}

function withCorrection(pis: string, sum: number): string {
  const adjusted = sum + 2;
  let dv = 11 - (adjusted % 11);

  if (dv === 11) {
    dv = 0;
  }

  return `${pis}001${String(dv)}`;
}

/** A syntactically valid bank boleto "linha digitável" with random content, for examples and tests. */
export function generateBoleto(): string {
  const banks = ['001', '033', '104', '237', '341', '260', '077'];
  const bank = banks[Math.floor(Math.random() * banks.length)] ?? '341';
  const factor = String(1000 + Math.floor(Math.random() * 1500)).padStart(4, '0');
  const cents = String(1000 + Math.floor(Math.random() * 500000)).padStart(10, '0');
  const body = `${bank}9${factor}${cents}${randomDigits(25).join('')}`;
  const general = (() => {
    const dv =
      11 -
      (body.split('').reduceRight((sum, char, index) => sum + Number(char) * (((body.length - 1 - index) % 8) + 2), 0) %
        11);

    return dv === 0 || dv >= 10 ? 1 : dv;
  })();
  const barcode = `${body.slice(0, 4)}${String(general)}${body.slice(4)}`;
  const fields = [barcode.slice(0, 4) + barcode.slice(19, 24), barcode.slice(24, 34), barcode.slice(34, 44)];

  return fields.map((field) => field + String(mod10(field))).join('') + String(general) + barcode.slice(5, 19);
}
