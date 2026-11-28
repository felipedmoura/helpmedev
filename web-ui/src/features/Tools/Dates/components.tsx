import { Calculator, type CalculatorResult } from '_features/Tools/Kit/Calculator';
import { asNumber, asString, type OptionDef } from '_features/Tools/Kit/option-values';

import { dateDifference, parseIsoDate, shiftDate, todayIso, toIsoDate, type DateUnit } from './dates';

const weekdayFormat = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);

export function DaysBetweenDates() {
  return (
    <Calculator
      fields={[
        {
          kind: 'date',
          key: 'from',
          label: 'from',
          default: toIsoDate(new Date(Date.UTC(new Date().getFullYear(), 0, 1))),
        },
        { kind: 'date', key: 'to', label: 'to', default: todayIso() },
        { kind: 'checkbox', key: 'inclusive', label: 'inclusive', default: false },
      ]}
      compute={(values, t): CalculatorResult => {
        const from = parseIsoDate(asString(values.from));
        const to = parseIsoDate(asString(values.to));

        if (!from || !to) {
          return null;
        }

        const diff = dateDifference(from, to, values.inclusive === true);
        const absolute = Math.abs(diff.days);

        return {
          rows: [
            { label: t('days'), value: String(diff.days) },
            { label: t('weeksAndDays'), value: t('weeksAndDaysValue', { weeks: diff.weeks, days: diff.weekDays }) },
            {
              label: t('yearsMonthsDays'),
              value: t('yearsMonthsDaysValue', { years: diff.years, months: diff.months, days: diff.remainderDays }),
            },
            { label: t('businessDays'), value: String(diff.businessDays) },
            { label: t('hours'), value: String(absolute * 24) },
          ],
          notes: diff.days < 0 ? [t('negativeNote')] : undefined,
        };
      }}
    />
  );
}

const units: OptionDef = {
  kind: 'select',
  key: 'unit',
  label: 'unit',
  default: 'days',
  choices: [
    { value: 'days', label: 'unitDays' },
    { value: 'weeks', label: 'unitWeeks' },
    { value: 'months', label: 'unitMonths' },
    { value: 'years', label: 'unitYears' },
  ],
};

function ShiftCalculator({ sign }: { sign: 1 | -1 }) {
  return (
    <Calculator
      fields={[
        { kind: 'date', key: 'date', label: 'startDate', default: todayIso() },
        { kind: 'number', key: 'amount', label: 'amount', default: 30, min: 0, max: 100_000 },
        units,
      ]}
      compute={(values, t) => {
        const date = parseIsoDate(asString(values.date));

        if (!date) {
          return null;
        }

        const result = shiftDate(date, sign * asNumber(values.amount), asString(values.unit) as DateUnit);

        return {
          rows: [
            { label: t('resultDate'), value: toIsoDate(result) },
            { label: t('weekday'), value: weekdayFormat(result, t('locale')) },
          ],
        };
      }}
    />
  );
}

export function AddDays() {
  return <ShiftCalculator sign={1} />;
}

export function SubtractDays() {
  return <ShiftCalculator sign={-1} />;
}
