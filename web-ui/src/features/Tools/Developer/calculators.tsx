import { Calculator, type CalculatorResult } from '_features/Tools/Kit/Calculator';
import { asBoolean, asString } from '_features/Tools/Kit/option-values';

import { contrastRatio, formatColors, parseColor, wcagLevels } from './color';
import { convertDataSize, dataUnits, parseInBase, toBase, type DataUnit } from './numbers';
import { cidr, permissionsToOctal, permissionsToSymbolic, type Permissions } from './network';

const rows = (items: { label: string; value: string }[], notes?: string[]): CalculatorResult => ({
  rows: items,
  notes,
});

/* ------------------------------------------------------------------ color */

export function ColorConverter() {
  return (
    <Calculator
      fields={[
        {
          kind: 'text',
          key: 'color',
          label: 'color',
          default: '#3b82f6',
          placeholder: '#3b82f6, rgb(59 130 246), hsl(217 91% 60%)',
        },
        { kind: 'text', key: 'background', label: 'background', default: '#ffffff', placeholder: '#ffffff' },
      ]}
      compute={(values, t) => {
        const color = parseColor(asString(values.color));

        if (!asString(values.color).trim()) {
          return null;
        }
        if (!color) {
          return { error: t('invalidColor') };
        }

        const formats = formatColors(color);
        const background = parseColor(asString(values.background));
        const result = [
          { label: 'HEX', value: formats.hex },
          { label: 'RGB', value: formats.rgb },
          { label: 'HSL', value: formats.hsl },
          { label: 'OKLCH', value: formats.oklch },
        ];

        if (background) {
          const ratio = contrastRatio(color, background);
          const levels = wcagLevels(ratio);
          const mark = (pass: boolean) => (pass ? t('pass') : t('fail'));

          result.push(
            { label: t('contrast'), value: `${ratio.toFixed(2)} : 1` },
            {
              label: 'WCAG AA',
              value: `${t('normalText')}: ${mark(levels.aaNormal)} · ${t('largeText')}: ${mark(levels.aaLarge)}`,
            },
            {
              label: 'WCAG AAA',
              value: `${t('normalText')}: ${mark(levels.aaaNormal)} · ${t('largeText')}: ${mark(levels.aaaLarge)}`,
            },
          );
        }

        return rows(result, color.a < 1 ? [t('alphaNote')] : undefined);
      }}
    />
  );
}

/* ------------------------------------------------------------------ bases and sizes */

const baseChoices = [2, 8, 10, 16, 32, 36].map((base) => ({ value: String(base), text: String(base) }));

export function BaseConverter() {
  return (
    <Calculator
      fields={[
        { kind: 'text', key: 'value', label: 'value', default: '255' },
        { kind: 'select', key: 'base', label: 'fromBase', default: '10', choices: baseChoices },
      ]}
      compute={(values, t) => {
        const text = asString(values.value);

        if (!text.trim()) {
          return null;
        }

        const parsed = parseInBase(text, Number(asString(values.base)));

        if (parsed === null) {
          return { error: t('invalidDigits') };
        }

        return rows([
          { label: t('binary'), value: toBase(parsed, 2) },
          { label: t('octal'), value: toBase(parsed, 8) },
          { label: t('decimal'), value: toBase(parsed, 10) },
          { label: t('hexadecimal'), value: toBase(parsed, 16).toUpperCase() },
          { label: 'Base 32', value: toBase(parsed, 32).toUpperCase() },
          { label: 'Base 36', value: toBase(parsed, 36).toUpperCase() },
        ]);
      }}
    />
  );
}

export function DataSizeConverter() {
  return (
    <Calculator
      fields={[
        { kind: 'decimal', key: 'amount', label: 'amount', default: '1' },
        {
          kind: 'select',
          key: 'unit',
          label: 'unit',
          default: 'GB',
          choices: dataUnits.map((unit) => ({ value: unit.id, text: unit.id })),
        },
      ]}
      compute={(values, t) => {
        if (!asString(values.amount).trim()) {
          return null;
        }

        const result = convertDataSize(asString(values.amount), asString(values.unit) as DataUnit);

        return result
          ? rows(dataUnits.map((unit) => ({ label: unit.id, value: result[unit.id] })))
          : { error: t('invalidNumber') };
      }}
    />
  );
}

/* ------------------------------------------------------------------ chmod and CIDR */

const classes = ['owner', 'group', 'other'] as const;
const bits = ['read', 'write', 'execute'] as const;

export function ChmodCalculator() {
  const fields = [
    ...classes.flatMap((klass) =>
      bits.map((bit) => ({
        kind: 'checkbox' as const,
        key: `${klass}_${bit}`,
        label: `${klass}_${bit}`,
        default: klass === 'owner' ? true : bit !== 'write',
      })),
    ),
    { kind: 'checkbox' as const, key: 'setuid', label: 'setuid', default: false },
    { kind: 'checkbox' as const, key: 'setgid', label: 'setgid', default: false },
    { kind: 'checkbox' as const, key: 'sticky', label: 'sticky', default: false },
  ];

  return (
    <Calculator
      fields={fields}
      compute={(values) => {
        const triple = (klass: string): [boolean, boolean, boolean] => [
          asBoolean(values[`${klass}_read`]),
          asBoolean(values[`${klass}_write`]),
          asBoolean(values[`${klass}_execute`]),
        ];
        const permissions: Permissions = {
          owner: triple('owner'),
          group: triple('group'),
          other: triple('other'),
          setuid: asBoolean(values.setuid),
          setgid: asBoolean(values.setgid),
          sticky: asBoolean(values.sticky),
        };
        const octal = permissionsToOctal(permissions);

        return rows([
          { label: 'Octal', value: octal },
          { label: 'Symbolic', value: permissionsToSymbolic(permissions) },
          { label: 'chmod', value: `chmod ${octal} file` },
        ]);
      }}
    />
  );
}

export function CidrCalculator() {
  return (
    <Calculator
      fields={[
        {
          kind: 'text',
          key: 'cidr',
          label: 'cidr',
          default: '192.168.10.37/22',
          placeholder: '10.0.0.0/8, 2001:db8::/32',
        },
      ]}
      compute={(values, t) => {
        const text = asString(values.cidr);

        if (!text.trim()) {
          return null;
        }

        const info = cidr(text);

        if (!info) {
          return { error: t('invalidCidr') };
        }

        return rows([
          { label: t('network'), value: `${info.network}/${String(info.prefix)}` },
          { label: t('mask'), value: info.mask },
          ...(info.wildcard ? [{ label: t('wildcard'), value: info.wildcard }] : []),
          ...(info.broadcast ? [{ label: t('broadcast'), value: info.broadcast }] : []),
          { label: t('firstHost'), value: info.firstHost },
          { label: t('lastHost'), value: info.lastHost },
          { label: t('totalAddresses'), value: info.total.toLocaleString() },
          { label: t('usableHosts'), value: info.usable.toLocaleString() },
        ]);
      }}
    />
  );
}
