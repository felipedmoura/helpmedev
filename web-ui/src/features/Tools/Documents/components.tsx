import { ListGenerator } from '_features/Tools/Kit/ListGenerator';
import { asBoolean, asString, type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { times } from '_features/Tools/Kit/random';
import { Validator } from '_features/Tools/Kit/Validator';

import { bankCodes, formatBankAccount, generateBankAccount, validateBankAccount, type BankCode } from './bankAccount';
import { generateCep } from './cep';
import { generateCertificate, isValidCertificate, type CertificateType } from './certificate';
import { generateCnh, isValidCnh } from './cnh';
import { generateCnpj, isValidCnpj } from './cnpj';
import { generateCpf, isValidCpf } from './cpf';
import { cardBrandList, formatCardNumber, generateCard, validateCard, type CardBrand } from './creditCard';
import { formatPis, generatePis, isValidPis } from './pis';
import { generateRenavam, isValidRenavam } from './renavam';
import { generateRg, isValidRg } from './rg';
import { generateStateRegistration, isValidStateRegistration, stateRegistrationUfs } from './stateRegistration';
import { anyToUndefined, ufChoices } from './ufs';
import { formatVoterId, generateVoterId, isValidVoterId } from './voterId';

const formatted: OptionDef = { kind: 'checkbox', key: 'formatted', label: 'formatted', default: true };
const ufAny: OptionDef = { kind: 'select', key: 'uf', label: 'state', default: 'any', choices: ufChoices(true) };

const fmt = (values: OptionValues): boolean => asBoolean(values.formatted);
const uf = (values: OptionValues): string | undefined => anyToUndefined(asString(values.uf));

/* ------------------------------------------------------------------ generators */

export function CpfGenerator() {
  return (
    <ListGenerator
      options={[formatted, ufAny]}
      generate={(values, count) => times(count, () => generateCpf({ formatted: fmt(values), uf: uf(values) }))}
    />
  );
}

export function CnpjGenerator() {
  return (
    <ListGenerator
      options={[formatted, { kind: 'checkbox', key: 'alphanumeric', label: 'alphanumeric', default: false }]}
      generate={(values, count) =>
        times(count, () => generateCnpj({ formatted: fmt(values), alphanumeric: asBoolean(values.alphanumeric) }))
      }
    />
  );
}

export function PisGenerator() {
  return (
    <ListGenerator
      options={[formatted]}
      generate={(values, count) => times(count, () => generatePis({ formatted: fmt(values) }))}
    />
  );
}

export function RenavamGenerator() {
  return <ListGenerator generate={(_, count) => times(count, generateRenavam)} />;
}

export function CnhGenerator() {
  return <ListGenerator generate={(_, count) => times(count, generateCnh)} />;
}

export function VoterIdGenerator() {
  return (
    <ListGenerator
      options={[formatted, ufAny]}
      generate={(values, count) =>
        times(count, () => {
          const number = generateVoterId({ uf: uf(values) });

          return fmt(values) ? formatVoterId(number) : number;
        })
      }
    />
  );
}

export function RgGenerator() {
  return (
    <ListGenerator
      options={[formatted]}
      generate={(values, count) => times(count, () => generateRg({ formatted: fmt(values) }))}
    />
  );
}

export function CepGenerator() {
  return (
    <ListGenerator
      options={[formatted, ufAny]}
      generate={(values, count) => times(count, () => generateCep({ formatted: fmt(values), uf: uf(values) }))}
    />
  );
}

const certificateChoices = [
  { value: 'birth', label: 'birth' },
  { value: 'marriage', label: 'marriage' },
  { value: 'death', label: 'death' },
];

export function CertificateGenerator() {
  return (
    <ListGenerator
      options={[
        { kind: 'select', key: 'type', label: 'type', default: 'birth', choices: certificateChoices },
        formatted,
      ]}
      generate={(values, count) =>
        times(count, () =>
          generateCertificate({ type: asString(values.type) as CertificateType, formatted: fmt(values) }),
        )
      }
    />
  );
}

export function StateRegistrationGenerator() {
  return (
    <ListGenerator
      options={[
        { kind: 'select', key: 'uf', label: 'state', default: 'SP', choices: ufChoices(false, stateRegistrationUfs) },
        formatted,
      ]}
      generate={(values, count) =>
        times(count, () => generateStateRegistration(asString(values.uf), { formatted: fmt(values) }))
      }
    />
  );
}

const brandNames: Record<CardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  elo: 'Elo',
  hipercard: 'Hipercard',
  diners: 'Diners Club',
  discover: 'Discover',
  jcb: 'JCB',
};

export function CreditCardGenerator() {
  return (
    <ListGenerator
      defaultCount={5}
      maxCount={50}
      options={[
        {
          kind: 'select',
          key: 'brand',
          label: 'brand',
          default: 'any',
          choices: [
            { value: 'any', label: 'anyBrand' },
            ...cardBrandList.map((brand) => ({ value: brand, text: brandNames[brand] })),
          ],
        },
        { kind: 'checkbox', key: 'spaces', label: 'spaces', default: true },
      ]}
      generate={(values, count) =>
        times(count, () => {
          const card = generateCard(asString(values.brand) as CardBrand | 'any');
          const number = asBoolean(values.spaces) ? formatCardNumber(card.number) : card.number;

          return `${number} | ${card.expiry} | ${card.cvv} | ${brandNames[card.brand]}`;
        })
      }
    />
  );
}

const bankNames: Record<BankCode, string> = { '001': 'Banco do Brasil', '237': 'Bradesco', '341': 'Itaú' };
const bankChoices = bankCodes.map((code) => ({ value: code, text: `${code} · ${bankNames[code]}` }));

export function BankAccountGenerator() {
  return (
    <ListGenerator
      options={[{ kind: 'select', key: 'bank', label: 'bank', default: '001', choices: bankChoices }]}
      generate={(values, count) =>
        times(count, () => {
          const bank = asString(values.bank) as BankCode;

          return formatBankAccount(generateBankAccount(bank));
        })
      }
    />
  );
}

/* ------------------------------------------------------------------ validators */

const verdict = (valid: boolean) => ({ valid });

export function CpfValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidCpf(value))}
      sample={() => generateCpf({ formatted: true })}
      placeholder="000.000.000-00"
    />
  );
}

export function CnpjValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidCnpj(value))}
      sample={() => generateCnpj({ formatted: true })}
      placeholder="00.000.000/0000-00"
    />
  );
}

export function PisValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidPis(value))}
      sample={() => generatePis({ formatted: true })}
      placeholder={formatPis('00000000000')}
    />
  );
}

export function RenavamValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidRenavam(value))}
      sample={generateRenavam}
      placeholder="00000000000"
    />
  );
}

export function CnhValidator() {
  return <Validator validate={(value) => verdict(isValidCnh(value))} sample={generateCnh} placeholder="00000000000" />;
}

export function VoterIdValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidVoterId(value))}
      sample={() => formatVoterId(generateVoterId())}
      placeholder="0000 0000 0000"
    />
  );
}

export function RgValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidRg(value))}
      sample={() => generateRg({ formatted: true })}
      placeholder="00.000.000-0"
    />
  );
}

export function CertificateValidator() {
  return (
    <Validator
      validate={(value) => verdict(isValidCertificate(value))}
      sample={() => generateCertificate({ formatted: true })}
      placeholder="000000 00 00 0000 0 00000 000 0000000-00"
    />
  );
}

export function CreditCardValidator() {
  return (
    <Validator
      placeholder="0000 0000 0000 0000"
      sample={() => formatCardNumber(generateCard().number)}
      validate={(value, _values, t) => {
        const result = validateCard(value);

        return { valid: result.valid, detail: result.brand ? `${t('brand')}: ${brandNames[result.brand]}` : undefined };
      }}
    />
  );
}

export function BankAccountValidator() {
  return (
    <Validator
      options={[{ kind: 'select', key: 'bank', label: 'bank', default: '001', choices: bankChoices }]}
      placeholder="1234-5 / 12345678-9"
      sample={(values) => formatBankAccount(generateBankAccount(asString(values.bank) as BankCode))}
      validate={(value, values) => verdict(validateBankAccount(asString(values.bank) as BankCode, value))}
    />
  );
}

export function StateRegistrationValidator() {
  return (
    <Validator
      options={[
        { kind: 'select', key: 'uf', label: 'state', default: 'SP', choices: ufChoices(false, stateRegistrationUfs) },
      ]}
      sample={(values) => generateStateRegistration(asString(values.uf), { formatted: true })}
      validate={(value, values) => verdict(isValidStateRegistration(asString(values.uf), value))}
    />
  );
}
