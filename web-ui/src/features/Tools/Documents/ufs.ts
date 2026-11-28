import type { Choice } from '_features/Tools/Kit/option-values';

import { cpfRegion } from './cpf';

export const brazilianStates = Object.keys(cpfRegion).sort();

/** UF select choices; `withAny` prepends an "any state" entry (translated through the kit key `anyState`). */
export function ufChoices(withAny: boolean, only: readonly string[] = brazilianStates): Choice[] {
  return [
    ...(withAny ? [{ value: 'any', label: 'anyState' }] : []),
    ...only.toSorted().map((uf) => ({ value: uf, text: uf })),
  ];
}

export const anyToUndefined = (value: string): string | undefined => (value === 'any' ? undefined : value);
