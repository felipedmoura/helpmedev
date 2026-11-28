import { addMonths, dateDifference, parseIsoDate, shiftDate, toIsoDate } from './dates';

const d = (value: string): Date => parseIsoDate(value) as Date;

describe('dates', () => {
  it('parses only real calendar dates', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2023-02-29')).toBeNull();
    expect(parseIsoDate('2024-13-01')).toBeNull();
    expect(parseIsoDate('abc')).toBeNull();
  });

  it('counts days across a daylight-saving change', () => {
    expect(dateDifference(d('2024-03-01'), d('2024-03-31')).days).toBe(30);
    expect(dateDifference(d('2024-01-01'), d('2024-12-31'), true).days).toBe(366);
    expect(dateDifference(d('2024-03-31'), d('2024-03-01')).days).toBe(-30);
  });

  it('breaks the difference into years, months, days and business days', () => {
    const diff = dateDifference(d('2020-01-15'), d('2024-03-20'));

    expect(diff).toMatchObject({ years: 4, months: 2, remainderDays: 5 });
    expect(dateDifference(d('2024-05-06'), d('2024-05-13')).businessDays).toBe(5);
  });

  it('adds and subtracts units, clamping month ends', () => {
    expect(toIsoDate(shiftDate(d('2024-02-27'), 3, 'days'))).toBe('2024-03-01');
    expect(toIsoDate(shiftDate(d('2024-03-01'), -1, 'days'))).toBe('2024-02-29');
    expect(toIsoDate(addMonths(d('2024-01-31'), 1))).toBe('2024-02-29');
    expect(toIsoDate(shiftDate(d('2024-02-29'), 1, 'years'))).toBe('2025-02-28');
    expect(toIsoDate(shiftDate(d('2024-01-01'), 2, 'weeks'))).toBe('2024-01-15');
    expect(toIsoDate(shiftDate(d('2024-01-31'), -2, 'months'))).toBe('2023-11-30');
  });
});
