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

/** IBGE state codes, as used in fiscal access keys. */
export const ufCodes: Record<string, string> = {
  RO: '11',
  AC: '12',
  AM: '13',
  RR: '14',
  PA: '15',
  AP: '16',
  TO: '17',
  MA: '21',
  PI: '22',
  CE: '23',
  RN: '24',
  PB: '25',
  PE: '26',
  AL: '27',
  SE: '28',
  BA: '29',
  MG: '31',
  ES: '32',
  RJ: '33',
  SP: '35',
  PR: '41',
  SC: '42',
  RS: '43',
  MS: '50',
  MT: '51',
  GO: '52',
  DF: '53',
};
