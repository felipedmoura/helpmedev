import { randomInt, shuffle } from '_features/Tools/Kit/random';

export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  avoidAmbiguous: boolean;
}

const SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/~',
} as const;

const AMBIGUOUS = /[Il1|O0o`'"]/g;

export const MAX_PASSWORD_LENGTH = 128;

function activeSets(options: PasswordOptions): string[] {
  return (Object.keys(SETS) as (keyof typeof SETS)[])
    .filter((key) => options[key])
    .map((key) => (options.avoidAmbiguous ? SETS[key].replace(AMBIGUOUS, '') : SETS[key]));
}

/** Returns an empty string when no character class is enabled. Guarantees one character of every enabled class. */
export function generatePassword(options: PasswordOptions): string {
  const sets = activeSets(options);
  const length = Math.min(Math.max(options.length, sets.length), MAX_PASSWORD_LENGTH);

  if (sets.length === 0) {
    return '';
  }

  const pool = sets.join('');
  const required = sets.map((set) => set.charAt(randomInt(set.length)));
  const rest = Array.from({ length: length - required.length }, () => pool.charAt(randomInt(pool.length)));

  return shuffle([...required, ...rest]).join('');
}

/** Entropy in bits of a password drawn uniformly from the enabled classes. */
export function passwordEntropy(options: PasswordOptions): number {
  const size = activeSets(options).join('').length;

  return size === 0 ? 0 : Math.round(options.length * Math.log2(size));
}

export type PasswordStrength = 'weak' | 'fair' | 'strong' | 'excellent';

export function strengthOf(bits: number): PasswordStrength {
  if (bits < 50) {
    return 'weak';
  }

  if (bits < 75) {
    return 'fair';
  }

  return bits < 100 ? 'strong' : 'excellent';
}
