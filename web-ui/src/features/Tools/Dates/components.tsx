import { Calculator, type CalculatorResult } from '_features/Tools/Kit/Calculator';
import { asBoolean, asNumber, asString, type OptionDef } from '_features/Tools/Kit/option-values';

import { dateDifference, parseIsoDate, shiftDate, todayIso, toIsoDate, type DateUnit } from './dates';
import { addBusinessDays, brazilianHolidays, businessDaysBetween } from './holidays';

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

/* ------------------------------------------------------------------ business days and Brazilian holidays */

const optionalHolidays: OptionDef = { kind: 'checkbox', key: 'optional', label: 'includeOptional', default: false };

export function BusinessDays() {
  return (
    <Calculator
      fields={[
        { kind: 'date', key: 'from', label: 'from', default: todayIso() },
        {
          kind: 'date',
          key: 'to',
          label: 'to',
          default: toIsoDate(new Date(Date.UTC(new Date().getFullYear(), 11, 31))),
        },
        optionalHolidays,
      ]}
      compute={(values, t): CalculatorResult => {
        const from = parseIsoDate(asString(values.from));
        const to = parseIsoDate(asString(values.to));

        if (!from || !to) {
          return null;
        }

        return {
          rows: [
            {
              label: t('businessDaysResult'),
              value: String(businessDaysBetween(from, to, asBoolean(values.optional))),
            },
            { label: t('calendarDays'), value: String(Math.round((to.getTime() - from.getTime()) / 86_400_000)) },
          ],
          notes: [t('businessNote')],
        };
      }}
    />
  );
}

export function AddBusinessDays() {
  return (
    <Calculator
      fields={[
        { kind: 'date', key: 'start', label: 'startDate', default: todayIso() },
        { kind: 'number', key: 'amount', label: 'amount', default: 10, min: -3650, max: 3650 },
        optionalHolidays,
      ]}
      compute={(values, t): CalculatorResult => {
        const start = parseIsoDate(asString(values.start));

        if (!start) {
          return null;
        }

        const result = addBusinessDays(start, asNumber(values.amount), asBoolean(values.optional));

        return {
          rows: [
            { label: t('resultDate'), value: toIsoDate(result) },
            { label: t('weekday'), value: weekdayFormat(result, t('locale')) },
          ],
          notes: [t('businessNote')],
        };
      }}
    />
  );
}

export function BrazilianHolidays() {
  return (
    <Calculator
      fields={[{ kind: 'number', key: 'year', label: 'year', default: new Date().getFullYear(), min: 1900, max: 2200 }]}
      compute={(values, t): CalculatorResult => ({
        rows: brazilianHolidays(asNumber(values.year)).map((holiday) => {
          const date = parseIsoDate(holiday.date) ?? new Date();
          const label = new Intl.DateTimeFormat(t('locale'), {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            timeZone: 'UTC',
          }).format(date);

          return { label, value: `${t(`holiday_${holiday.id}`)}${holiday.optional ? ` (${t('optionalPoint')})` : ''}` };
        }),
        notes: [t('holidayNote')],
      })}
    />
  );
}
