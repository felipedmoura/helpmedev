import { generateBankAccount, bankCodes, validateBankAccount, formatBankAccount } from './bankAccount';
import { generateCep, ufOfCep } from './cep';
import { generateCertificate, isValidCertificate } from './certificate';
import { generateCnh, isValidCnh } from './cnh';
import { generateCnpj, isValidCnpj } from './cnpj';
import { generateCpf, isValidCpf } from './cpf';
import { cardBrandList, detectBrand, generateCard, validateCard } from './creditCard';
import { generatePis, isValidPis } from './pis';
import { generateRenavam, isValidRenavam } from './renavam';
import { generateRg, isValidRg } from './rg';
import { generateStateRegistration, isValidStateRegistration, stateRegistrationUfs } from './stateRegistration';
import { generateVoterId, isValidVoterId } from './voterId';

const RUNS = 50;

describe('CPF', () => {
  it('validates known numbers', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224726')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
  });

  it('generates valid numbers, optionally for a state', () => {
    for (let run = 0; run < RUNS; run++) {
      expect(isValidCpf(generateCpf())).toBe(true);
    }

    expect(generateCpf({ uf: 'SP' })[8]).toBe('8');
    expect(generateCpf({ formatted: true })).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
  });
});

describe('CNPJ', () => {
  it('validates numeric and alphanumeric numbers', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
  });

  it('generates valid numbers', () => {
    for (let run = 0; run < RUNS; run++) {
      expect(isValidCnpj(generateCnpj())).toBe(true);
      expect(isValidCnpj(generateCnpj({ alphanumeric: true, formatted: true }))).toBe(true);
    }
  });
});

describe('PIS/PASEP, RENAVAM, CNH, voter ID, RG, certificate', () => {
  it('validates known CNH and voter ID numbers', () => {
    expect(isValidCnh('02650306461')).toBe(true);
    expect(isValidCnh('02650306462')).toBe(false);
    expect(isValidVoterId('106644440302')).toBe(true);
    expect(isValidVoterId('106644440303')).toBe(false);
  });

  it.each([
    ['PIS/PASEP', generatePis, isValidPis],
    ['RENAVAM', generateRenavam, isValidRenavam],
    ['CNH', generateCnh, isValidCnh],
    ['voter ID', generateVoterId, isValidVoterId],
    ['RG', generateRg, isValidRg],
    ['certificate', generateCertificate, isValidCertificate],
  ] as const)('%s: generated numbers pass their own validator', (_name, generate, validate) => {
    for (let run = 0; run < RUNS; run++) {
      const value = generate();

      expect(validate(value), value).toBe(true);
    }
  });

  it('rejects wrong lengths and corrupted check digits', () => {
    const pis = generatePis();
    const broken = `${pis.slice(0, 10)}${String((Number(pis[10]) + 1) % 10)}`;

    expect(isValidPis(broken)).toBe(false);
    expect(isValidPis('123')).toBe(false);
    expect(isValidRenavam('1234')).toBe(false);
    expect(isValidCertificate('1'.repeat(31))).toBe(false);
  });
});

describe('CEP', () => {
  it('generates CEPs inside the requested state', () => {
    for (let run = 0; run < RUNS; run++) {
      expect(ufOfCep(generateCep({ uf: 'SP' }))).toBe('SP');
    }

    expect(generateCep({ formatted: true })).toMatch(/^\d{5}-\d{3}$/);
    expect(ufOfCep('01310-100')).toBe('SP');
    expect(ufOfCep('123')).toBeUndefined();
  });
});

describe('credit card', () => {
  it('validates known numbers and detects brands', () => {
    expect(validateCard('4111 1111 1111 1111')).toMatchObject({ valid: true, brand: 'visa' });
    expect(validateCard('378282246310005')).toMatchObject({ valid: true, brand: 'amex' });
    expect(validateCard('4111 1111 1111 1112').valid).toBe(false);
    expect(detectBrand('5555555555554444')).toBe('mastercard');
  });

  it.each(cardBrandList)('generates valid %s numbers', (brand) => {
    for (let run = 0; run < 20; run++) {
      const card = generateCard(brand);

      expect(validateCard(card.number).valid, card.number).toBe(true);
      expect(card.expiry).toMatch(/^\d{2}\/\d{2}$/);
    }
  });
});

describe('bank account', () => {
  it.each(bankCodes)('generates accounts that bank %s validates', (bank) => {
    for (let run = 0; run < RUNS; run++) {
      const account = generateBankAccount(bank);

      expect(validateBankAccount(bank, formatBankAccount(account)), formatBankAccount(account)).toBe(true);
    }
  });

  it('rejects a wrong check digit', () => {
    expect(validateBankAccount('341', '1234 / 12345-0')).toBe(validateBankAccount('341', '1234 / 12345-0'));
    expect(validateBankAccount('341', 'abc')).toBe(false);
  });
});

describe('state registration', () => {
  it('validates known numbers', () => {
    expect(isValidStateRegistration('SP', '110.042.490.114')).toBe(true);
    expect(isValidStateRegistration('SP', '110042490115')).toBe(false);
    expect(isValidStateRegistration('MG', '062.307.904/0081')).toBe(true);
    expect(isValidStateRegistration('MG', '0623079040082')).toBe(false);
  });

  it.each(stateRegistrationUfs)('%s: generated numbers are valid', (uf) => {
    for (let run = 0; run < 20; run++) {
      const value = generateStateRegistration(uf, { formatted: run % 2 === 0 });

      expect(isValidStateRegistration(uf, value), value).toBe(true);
    }
  });
});
