import { onlyDigits, pick, randomBetween, randomDigits } from '_features/Tools/Kit/random';

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'elo' | 'hipercard' | 'diners' | 'discover' | 'jcb';

interface BrandSpec {
  /** Possible issuer prefixes (BIN ranges). */
  prefixes: readonly string[];
  lengths: readonly number[];
  cvvLength: number;
}

export const cardBrands: Readonly<Record<CardBrand, BrandSpec>> = {
  visa: { prefixes: ['4'], lengths: [16], cvvLength: 3 },
  mastercard: { prefixes: ['51', '52', '53', '54', '55', '2221', '2420', '2720'], lengths: [16], cvvLength: 3 },
  amex: { prefixes: ['34', '37'], lengths: [15], cvvLength: 4 },
  elo: { prefixes: ['636368', '438935', '504175', '451416', '509048', '627780'], lengths: [16], cvvLength: 3 },
  hipercard: { prefixes: ['606282', '3841'], lengths: [16], cvvLength: 3 },
  diners: { prefixes: ['36', '300', '305'], lengths: [14], cvvLength: 3 },
  discover: { prefixes: ['6011', '65', '644'], lengths: [16], cvvLength: 3 },
  jcb: { prefixes: ['3528', '3589', '3540'], lengths: [16], cvvLength: 3 },
};

export const cardBrandList = Object.keys(cardBrands) as CardBrand[];

export function luhnCheck(digits: string): boolean {
  let sum = 0;
  let double = false;

  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = Number(digits[index]);

    if (double) {
      digit *= 2;
      digit = digit > 9 ? digit - 9 : digit;
    }

    sum += digit;
    double = !double;
  }

  return sum % 10 === 0;
}

function luhnDigit(partial: string): number {
  for (let candidate = 0; candidate < 10; candidate++) {
    if (luhnCheck(`${partial}${String(candidate)}`)) {
      return candidate;
    }
  }

  return 0;
}

/** Brand by issuer prefix, or undefined when no known brand matches. */
export function detectBrand(value: string): CardBrand | undefined {
  const digits = onlyDigits(value);
  let best: { brand: CardBrand; length: number } | undefined;

  for (const brand of cardBrandList) {
    for (const prefix of cardBrands[brand].prefixes) {
      if (digits.startsWith(prefix) && prefix.length > (best?.length ?? 0)) {
        best = { brand, length: prefix.length };
      }
    }
  }

  return best?.brand;
}

export interface GeneratedCard {
  brand: CardBrand;
  number: string;
  expiry: string;
  cvv: string;
}

export function formatCardNumber(value: string): string {
  return value.length === 15
    ? value.replace(/^(\d{4})(\d{6})(\d{5})$/, '$1 $2 $3')
    : value.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function generateCard(brand: CardBrand | 'any' = 'any'): GeneratedCard {
  const chosen = brand === 'any' ? pick(cardBrandList) : brand;
  const spec = cardBrands[chosen];
  const length = pick(spec.lengths);
  const prefix = pick(spec.prefixes);
  const partial = `${prefix}${randomDigits(length - prefix.length - 1).join('')}`;
  const year = new Date().getFullYear() + randomBetween(1, 6);

  return {
    brand: chosen,
    number: `${partial}${String(luhnDigit(partial))}`,
    expiry: `${String(randomBetween(1, 12)).padStart(2, '0')}/${String(year).slice(2)}`,
    cvv: randomDigits(spec.cvvLength).join(''),
  };
}

export interface CardValidation {
  valid: boolean;
  brand?: CardBrand;
  /** Luhn passed and the length is the one the brand uses. */
  lengthOk: boolean;
}

export function validateCard(value: string): CardValidation {
  const digits = onlyDigits(value);
  const brand = detectBrand(digits);
  const lengthOk = brand
    ? cardBrands[brand].lengths.includes(digits.length)
    : digits.length >= 12 && digits.length <= 19;
  const luhn = digits.length > 1 && luhnCheck(digits);

  return { valid: luhn && lengthOk, brand, lengthOk };
}
