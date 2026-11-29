import { formatCep } from './cep';
import { formatCnpj, normalizeCnpj } from './cnpj';
import { formatCpf } from './cpf';

export type MaskMode = 'format' | 'strip';

/** Formats or strips the punctuation of one CPF (11 digits), CNPJ (14 characters) or CEP (8 digits); anything else is kept. */
export function maskDocument(line: string, mode: MaskMode): string {
  const value = line.trim();

  if (!value) {
    return '';
  }

  const digits = value.replace(/\D/g, '');
  const alphanumeric = normalizeCnpj(value);

  if (mode === 'strip') {
    if (/^[\d.\-/\s]+$/.test(value) && [8, 11, 14].includes(digits.length)) {
      return digits;
    }

    return alphanumeric.length === 14 && /^[0-9A-Z.\-/\s]+$/i.test(value) ? alphanumeric : value;
  }

  if (/^\d+$/.test(digits) && /^[\d.\-/\s]+$/.test(value)) {
    if (digits.length === 11) {
      return formatCpf(digits);
    }
    if (digits.length === 14) {
      return formatCnpj(digits);
    }
    if (digits.length === 8) {
      return formatCep(digits);
    }
  }

  return alphanumeric.length === 14 && /^[0-9A-Z.\-/\s]+$/i.test(value) ? formatCnpj(alphanumeric) : value;
}

export function maskDocuments(input: string, mode: MaskMode): string {
  return input
    .split(/\r?\n/)
    .map((line) => maskDocument(line, mode))
    .join('\n');
}
