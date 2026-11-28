import { digitsOf, onlyDigits, randomDigits, weightedSum } from '_features/Tools/Kit/random';

export type BankCode = '001' | '237' | '341';

interface BankSpec {
  agencyLength: number;
  accountLength: number;
  /** Check digit of the agency, when the bank has one. */
  agencyDigit?: (digits: readonly number[]) => string;
  accountDigit: (agency: readonly number[], account: readonly number[]) => string;
}

function mod11(digits: readonly number[], weights: readonly number[], style: 'bb' | 'bradesco'): string {
  const remainder = weightedSum(digits, weights) % 11;

  if (style === 'bb') {
    const dv = 11 - remainder;

    return dv === 10 ? 'X' : String(dv === 11 ? 0 : dv);
  }

  const dv = 11 - remainder;

  if (remainder === 0) {
    return '0';
  }

  return remainder === 1 ? 'P' : String(dv);
}

/** Itaú: modulo 10 over agency + account, weights 2,1,2,1…, products above 9 add their digits. */
function mod10(digits: readonly number[]): string {
  let sum = 0;

  digits.forEach((digit, index) => {
    const product = digit * (index % 2 === 0 ? 2 : 1);

    sum += product > 9 ? product - 9 : product;
  });

  return String((10 - (sum % 10)) % 10);
}

export const banks: Readonly<Record<BankCode, BankSpec>> = {
  '001': {
    agencyLength: 4,
    accountLength: 8,
    agencyDigit: (digits) => mod11(digits, [5, 4, 3, 2], 'bb'),
    accountDigit: (_agency, account) => mod11(account, [9, 8, 7, 6, 5, 4, 3, 2], 'bb'),
  },
  '237': {
    agencyLength: 4,
    accountLength: 7,
    agencyDigit: (digits) => mod11(digits, [5, 4, 3, 2], 'bradesco'),
    accountDigit: (_agency, account) => mod11(account, [2, 7, 6, 5, 4, 3, 2], 'bradesco'),
  },
  '341': {
    agencyLength: 4,
    accountLength: 5,
    accountDigit: (agency, account) => mod10([...agency, ...account]),
  },
};

export const bankCodes = Object.keys(banks) as BankCode[];

export interface BankAccount {
  bank: BankCode;
  agency: string;
  agencyDigit?: string;
  account: string;
  accountDigit: string;
}

function compute(bank: BankCode, agency: readonly number[], account: readonly number[]): BankAccount {
  const spec = banks[bank];

  return {
    bank,
    agency: agency.join(''),
    agencyDigit: spec.agencyDigit?.(agency),
    account: account.join(''),
    accountDigit: spec.accountDigit(agency, account),
  };
}

export function generateBankAccount(bank: BankCode): BankAccount {
  const spec = banks[bank];

  return compute(bank, randomDigits(spec.agencyLength), randomDigits(spec.accountLength));
}

export function formatBankAccount(account: BankAccount): string {
  const agency = account.agencyDigit ? `${account.agency}-${account.agencyDigit}` : account.agency;

  return `${agency} / ${account.account}-${account.accountDigit}`;
}

/** Parses "agency[-dv] account[-dv]" (any separators) and checks the digits against the bank's algorithm. */
export function validateBankAccount(bank: BankCode, input: string): boolean {
  const spec = banks[bank];
  const parts = input
    .toUpperCase()
    .split(/[\s/|;,]+/)
    .filter(Boolean);

  if (parts.length !== 2) {
    return false;
  }

  const [agencyPart = '', accountPart = ''] = parts;
  const split = (part: string, length: number): [string, string | undefined] | null => {
    const [number = '', dv] = part.split('-');
    const clean = onlyDigits(number);

    return clean.length === length ? [clean, dv?.trim() || undefined] : null;
  };
  const agency = split(agencyPart, spec.agencyLength);
  const account = split(accountPart, spec.accountLength);

  if (!agency || !account || account[1] === undefined) {
    return false;
  }

  const expected = compute(bank, digitsOf(agency[0]), digitsOf(account[0]));

  if (spec.agencyDigit && agency[1] !== undefined && agency[1] !== expected.agencyDigit) {
    return false;
  }

  return account[1] === expected.accountDigit;
}
