export type OptionValues = Record<string, string | number | boolean>;

interface Base {
  key: string;
  /** Translation key (in the tool namespace). */
  label: string;
}

export interface Choice {
  value: string;
  /** Translation key; ignored when `text` is set. */
  label?: string;
  /** Literal text, for values that are not translated (UF codes, bank names). */
  text?: string;
}

export type OptionDef =
  | (Base & { kind: 'checkbox'; default: boolean })
  | (Base & { kind: 'select'; default: string; choices: readonly Choice[] })
  | (Base & { kind: 'number'; default: number; min: number; max: number })
  | (Base & { kind: 'text'; default: string; width?: string; placeholder?: string })
  | (Base & { kind: 'decimal'; default: string; width?: string; placeholder?: string })
  | (Base & { kind: 'date'; default: string });

export function defaultValues(options: readonly OptionDef[]): OptionValues {
  return Object.fromEntries(options.map((option) => [option.key, option.default]));
}

export const asBoolean = (value: OptionValues[string] | undefined): boolean => value === true;
export const asString = (value: OptionValues[string] | undefined): string => (typeof value === 'string' ? value : '');
export const asNumber = (value: OptionValues[string] | undefined): number => (typeof value === 'number' ? value : 0);
