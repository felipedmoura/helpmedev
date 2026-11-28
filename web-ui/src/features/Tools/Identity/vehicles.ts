import { chance, pick, randomBetween, randomDigits, randomInt, times } from '_features/Tools/Kit/random';
import { generateRenavam } from '_features/Tools/Documents/renavam';

import { colors, fuels, vehicles } from './data';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const randomLetters = (count: number): string => times(count, () => LETTERS.charAt(randomInt(26))).join('');

export type PlateStyle = 'mercosur' | 'legacy';

export function generatePlate(options: { style?: PlateStyle | 'any'; formatted?: boolean } = {}): string {
  const style = options.style && options.style !== 'any' ? options.style : chance(50) ? 'mercosur' : 'legacy';

  if (style === 'legacy') {
    const digits = randomDigits(4).join('');

    return options.formatted ? `${randomLetters(3)}-${digits}` : `${randomLetters(3)}${digits}`;
  }

  return `${randomLetters(3)}${String(randomInt(10))}${randomLetters(1)}${randomDigits(2).join('')}`;
}

const VIN_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
const VIN_VALUES: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
  J: 1,
  K: 2,
  L: 3,
  M: 4,
  N: 5,
  P: 7,
  R: 9,
  S: 2,
  T: 3,
  U: 4,
  V: 5,
  W: 6,
  X: 7,
  Y: 8,
  Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** ISO 3779 / North American check digit at position 9; `X` stands for 10. */
export function vinCheckDigit(vin: string): string {
  const sum = Array.from(vin).reduce((total, char, index) => {
    const value = /\d/.test(char) ? Number(char) : (VIN_VALUES[char] ?? 0);

    return total + value * (VIN_WEIGHTS[index] ?? 0);
  }, 0);
  const remainder = sum % 11;

  return remainder === 10 ? 'X' : String(remainder);
}

export function generateVin(): string {
  const body = times(17, () => VIN_ALPHABET.charAt(randomInt(VIN_ALPHABET.length))).join('');
  const withCheck = `${body.slice(0, 8)}0${body.slice(9)}`;

  return `${withCheck.slice(0, 8)}${vinCheckDigit(withCheck)}${withCheck.slice(9)}`;
}

export interface Vehicle {
  brand: string;
  model: string;
  year: number;
  modelYear: number;
  color: string;
  fuel: string;
  plate: string;
  renavam: string;
  chassis: string;
}

export function generateVehicle(): Vehicle {
  const { brand, models } = pick(vehicles);
  const year = randomBetween(2008, new Date().getFullYear());

  return {
    brand,
    model: pick(models),
    year,
    modelYear: chance(70) ? year : year + 1,
    color: pick(colors),
    fuel: pick(fuels),
    plate: generatePlate({ formatted: true }),
    renavam: generateRenavam(),
    chassis: generateVin(),
  };
}
