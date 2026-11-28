import { allEqual, pick } from '_features/Tools/Kit/random';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Alphanumeric CNPJ (valid since July 2026): every character is worth its ASCII code minus 48. */
const valueOf = (char: string): number => char.charCodeAt(0) - 48;

function checkDigit(chars: string): number {
  let weight = 2;
  let sum = 0;

  for (let index = chars.length - 1; index >= 0; index--) {
    sum += valueOf(chars[index] ?? '0') * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }

  const remainder = sum % 11;

  return remainder < 2 ? 0 : 11 - remainder;
}

export function formatCnpj(value: string): string {
  return value.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, '$1.$2.$3/$4-$5');
}

export function normalizeCnpj(value: string): string {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}

export function generateCnpj(options: { formatted?: boolean; alphanumeric?: boolean } = {}): string {
  const alphabet = Array.from(options.alphanumeric ? ALPHABET : ALPHABET.slice(0, 10));
  let root = Array.from({ length: 8 }, () => pick(alphabet)).join('');

  if (allEqual(root)) {
    root = `${root.slice(0, 7)}${root.endsWith('1') ? '2' : '1'}`;
  }

  const body = `${root}0001`;
  const first = checkDigit(body);
  const second = checkDigit(`${body}${String(first)}`);
  const cnpj = `${body}${String(first)}${String(second)}`;

  return options.formatted ? formatCnpj(cnpj) : cnpj;
}

export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeCnpj(value);

  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj) || allEqual(cnpj)) {
    return false;
  }

  const first = checkDigit(cnpj.slice(0, 12));

  return String(first) === cnpj[12] && String(checkDigit(cnpj.slice(0, 13))) === cnpj[13];
}
