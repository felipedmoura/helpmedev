import { useState } from 'react';

import { Calculator, type CalculatorResult } from '_features/Tools/Kit/Calculator';
import { asString } from '_features/Tools/Kit/option-values';
import { TextTransform } from '_features/Tools/Kit/TextTransform';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Button, CopyButton, Field, Input, Output, SegmentedControl } from '_ui';

import { cleanNumber, evaluate, ExpressionError, type AngleMode } from './expression';
import {
  divisorsOf,
  euclidSteps,
  formatNumber,
  fromRoman,
  gcd,
  lcm,
  MAX_FACTORIZE,
  MAX_ROMAN,
  parseIntegers,
  parseNumber,
  primeFactors,
  toRoman,
} from './numbers';

const ok = (rows: { label: string; value: string }[], notes?: string[]): CalculatorResult => ({ rows, notes });

/* ------------------------------------------------------------------ calculator */

const keypad = [
  '7',
  '8',
  '9',
  '÷',
  '(',
  '4',
  '5',
  '6',
  '×',
  ')',
  '1',
  '2',
  '3',
  '-',
  '^',
  '0',
  '.',
  '%',
  '+',
  '!',
] as const;
const functionKeys = ['sqrt(', 'sin(', 'cos(', 'tan(', 'ln(', 'log(', 'abs(', 'pi'] as const;

export function OnlineCalculator() {
  const { t } = useToolTranslation();
  const [expression, setExpression] = useState('2 * (3 + 4) ^ 2');
  const [angle, setAngle] = useState<AngleMode>('deg');
  const [history, setHistory] = useState<{ expression: string; result: string }[]>([]);

  let result = '';
  let error = '';

  if (expression.trim() !== '') {
    try {
      result = String(cleanNumber(evaluate(expression, angle)));
    } catch (caught) {
      error = caught instanceof ExpressionError ? t(`error_${caught.message}`) : t('error_syntax');
    }
  }

  const append = (value: string) => {
    setExpression((current) => current + value);
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <div className="min-w-64 flex-1">
          <Field label={t('expression')} hint={t('hint')} error={error || undefined}>
            {(props) => (
              <Input
                {...props}
                value={expression}
                autoComplete="off"
                onChange={(event) => {
                  setExpression(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && result !== '') {
                    setHistory((current) => [{ expression, result }, ...current].slice(0, 20));
                    setExpression(result);
                  }
                }}
              />
            )}
          </Field>
        </div>
        <SegmentedControl
          label={t('angle')}
          value={angle}
          onChange={setAngle}
          options={[
            { value: 'deg', label: t('degrees') },
            { value: 'rad', label: t('radians') },
          ]}
        />
      </ToolToolbar>

      <Output aria-label={t('result')} className="text-2xl">
        {result || '—'}
      </Output>

      <div className="flex flex-wrap items-start gap-4">
        <div className="grid grid-cols-5 gap-1.5">
          {keypad.map((key) => (
            <Button
              key={key}
              className="w-12"
              onClick={() => {
                append(key);
              }}
            >
              {key}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {functionKeys.map((key) => (
            <Button
              key={key}
              variant="ghost"
              onClick={() => {
                append(key);
              }}
            >
              {key}
            </Button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Button
            variant="ghost"
            onClick={() => {
              setExpression((current) => current.slice(0, -1));
            }}
          >
            ⌫
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setExpression('');
            }}
          >
            {t('clear')}
          </Button>
          <CopyButton value={result} />
        </div>
      </div>

      {history.length > 0 && (
        <ToolPane title={t('history')}>
          <ul className="flex flex-col gap-1 font-mono text-sm">
            {history.map((entry, index) => (
              <li key={`${String(index)}-${entry.expression}`}>
                {entry.expression} = <strong>{entry.result}</strong>
              </li>
            ))}
          </ul>
        </ToolPane>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ roman numerals */

export function RomanNumerals() {
  return (
    <TextTransform
      sample={'2024\nMCMXCIV\n49'}
      inputLabel="values"
      transform={(input, _values, t) => {
        const errors: string[] = [];
        const lines = input.split(/\r\n|\r|\n/).map((line) => {
          const value = line.trim();

          if (value === '') {
            return '';
          }

          if (/^\d+$/.test(value)) {
            const roman = toRoman(Number(value));

            if (roman === null) {
              errors.push(t('outOfRange', { value, max: MAX_ROMAN }));
            }

            return roman ?? '';
          }

          const arabic = fromRoman(value);

          if (arabic === null) {
            errors.push(t('invalidValue', { value }));
          }

          return arabic === null ? '' : String(arabic);
        });

        return errors.length > 0 ? { error: errors.join(' ') } : lines.join('\n');
      }}
    />
  );
}

/* ------------------------------------------------------------------ factors, gcd, lcm */

export function Factorize() {
  return (
    <Calculator
      fields={[{ kind: 'decimal', key: 'value', label: 'number', default: '360', width: 'w-48' }]}
      compute={(values, t) => {
        const raw = asString(values.value).trim();

        if (raw === '') {
          return null;
        }

        const value = Number(raw);

        if (!Number.isSafeInteger(value) || value < 2) {
          return { error: t('invalidNumber') };
        }

        if (value > MAX_FACTORIZE) {
          return { error: t('tooLarge', { max: MAX_FACTORIZE.toLocaleString('en-US').replace(/,/g, ' ') }) };
        }

        const factors = [...primeFactors(value)];
        const prime = factors.length === 1 && factors[0]?.[1] === 1;
        const divisors = value <= 1e12 ? divisorsOf(value) : [];

        return ok([
          { label: t('isPrime'), value: prime ? t('yes') : t('no') },
          {
            label: t('primeFactors'),
            value: factors
              .map(([base, exponent]) => (exponent > 1 ? `${String(base)}^${String(exponent)}` : String(base)))
              .join(' × '),
          },
          ...(divisors.length > 0
            ? [{ label: t('divisors', { count: divisors.length }), value: divisors.join(', ') }]
            : []),
        ]);
      }}
    />
  );
}

function ListCalculator({ kind }: { kind: 'gcd' | 'lcm' }) {
  return (
    <Calculator
      fields={[{ kind: 'text', key: 'values', label: 'numbers', default: '48, 18, 30', width: 'w-72' }]}
      compute={(values, t) => {
        const raw = asString(values.values);

        if (raw.trim() === '') {
          return null;
        }

        const numbers = parseIntegers(raw);

        if (!numbers || numbers.length < 2) {
          return { error: t('needTwoIntegers') };
        }

        const combine = kind === 'gcd' ? gcd : lcm;
        const result = numbers.reduce((total, current) => combine(total, current));
        const steps = kind === 'gcd' && numbers.length === 2 ? euclidSteps(numbers[0] ?? 0, numbers[1] ?? 0) : [];

        return ok(
          [
            { label: kind === 'gcd' ? t('gcd') : t('lcm'), value: String(result) },
            ...steps.map((step, index) => ({
              label: t('step', { index: index + 1 }),
              value: `${String(step.dividend)} = ${String(step.divisor)} × ${String(step.quotient)} + ${String(step.remainder)}`,
            })),
          ],
          steps.length > 0 ? [t('euclidNote')] : undefined,
        );
      }}
    />
  );
}

export function GcdCalculator() {
  return <ListCalculator kind="gcd" />;
}

export function LcmCalculator() {
  return <ListCalculator kind="lcm" />;
}

/* ------------------------------------------------------------------ percentage, rule of three, remainder */

type PercentMode = 'of' | 'whatPercent' | 'increase' | 'decrease' | 'change';

export function Percentage() {
  return (
    <Calculator
      fields={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'of',
          choices: [
            { value: 'of', label: 'modeOf' },
            { value: 'whatPercent', label: 'modeWhatPercent' },
            { value: 'increase', label: 'modeIncrease' },
            { value: 'decrease', label: 'modeDecrease' },
            { value: 'change', label: 'modeChange' },
          ],
        },
        { kind: 'decimal', key: 'a', label: 'valueA', default: '15', width: 'w-32' },
        { kind: 'decimal', key: 'b', label: 'valueB', default: '200', width: 'w-32' },
      ]}
      caption={(t) => t('captionHelp')}
      compute={(values, t) => {
        const a = parseNumber(asString(values.a));
        const b = parseNumber(asString(values.b));

        if (Number.isNaN(a) || Number.isNaN(b)) {
          return asString(values.a) === '' || asString(values.b) === '' ? null : { error: t('invalidNumber') };
        }

        switch (asString(values.mode) as PercentMode) {
          case 'of':
            return ok([{ label: t('resultOf', { a, b }), value: formatNumber((a / 100) * b) }]);
          case 'whatPercent':
            return b === 0
              ? { error: t('divisionByZero') }
              : ok([{ label: t('resultWhatPercent', { a, b }), value: `${formatNumber((a / b) * 100)}%` }]);
          case 'increase':
            return ok([{ label: t('resultIncrease', { a, b }), value: formatNumber(b * (1 + a / 100)) }]);
          case 'decrease':
            return ok([{ label: t('resultDecrease', { a, b }), value: formatNumber(b * (1 - a / 100)) }]);
          default:
            return a === 0
              ? { error: t('divisionByZero') }
              : ok([{ label: t('resultChange', { a, b }), value: `${formatNumber(((b - a) / Math.abs(a)) * 100)}%` }]);
        }
      }}
    />
  );
}

export function RuleOfThree() {
  return (
    <Calculator
      fields={[
        {
          kind: 'select',
          key: 'type',
          label: 'type',
          default: 'direct',
          choices: [
            { value: 'direct', label: 'direct' },
            { value: 'inverse', label: 'inverse' },
          ],
        },
        { kind: 'decimal', key: 'a', label: 'a', default: '3', width: 'w-28' },
        { kind: 'decimal', key: 'b', label: 'b', default: '12', width: 'w-28' },
        { kind: 'decimal', key: 'c', label: 'c', default: '5', width: 'w-28' },
      ]}
      caption={(t) => t('caption')}
      compute={(values, t) => {
        const [a, b, c] = ['a', 'b', 'c'].map((key) => parseNumber(asString(values[key])));

        if ([a, b, c].some((value) => value === undefined || Number.isNaN(value))) {
          return ['a', 'b', 'c'].every((key) => asString(values[key]).trim() !== '')
            ? { error: t('invalidNumber') }
            : null;
        }

        const inverse = asString(values.type) === 'inverse';
        const divisor = inverse ? (c as number) : (a as number);

        if (divisor === 0) {
          return { error: t('divisionByZero') };
        }

        const x = inverse ? ((a as number) * (b as number)) / divisor : ((b as number) * (c as number)) / divisor;

        return ok([{ label: 'x', value: formatNumber(x) }], [inverse ? t('formulaInverse') : t('formulaDirect')]);
      }}
    />
  );
}

export function DivisionRemainder() {
  return (
    <Calculator
      fields={[
        { kind: 'decimal', key: 'dividend', label: 'dividend', default: '17', width: 'w-32' },
        { kind: 'decimal', key: 'divisor', label: 'divisor', default: '5', width: 'w-32' },
      ]}
      compute={(values, t) => {
        const dividend = parseNumber(asString(values.dividend));
        const divisor = parseNumber(asString(values.divisor));

        if (Number.isNaN(dividend) || Number.isNaN(divisor)) {
          return asString(values.dividend) === '' || asString(values.divisor) === ''
            ? null
            : { error: t('invalidNumber') };
        }

        if (divisor === 0) {
          return { error: t('divisionByZero') };
        }

        const quotient = Math.trunc(dividend / divisor);
        const remainder = cleanNumber(dividend - quotient * divisor);
        const modulo = cleanNumber(((dividend % divisor) + divisor) % divisor);

        return ok(
          [
            { label: t('quotient'), value: String(quotient) },
            { label: t('remainder'), value: String(remainder) },
            { label: t('modulo'), value: String(modulo) },
            { label: t('decimalResult'), value: formatNumber(dividend / divisor) },
          ],
          [`${String(dividend)} = ${String(divisor)} × ${String(quotient)} + ${String(remainder)}`],
        );
      }}
    />
  );
}
