import { parseIsoDate, toIsoDate } from './dates';
import { addBusinessDays, brazilianHolidays, businessDaysBetween, easterSunday } from './holidays';

const date = (iso: string): Date => parseIsoDate(iso) as Date;

describe('holidays', () => {
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
  ])('computes Easter %i', (year, iso) => {
    expect(toIsoDate(easterSunday(year))).toBe(iso);
  });

  it('lists national holidays with the movable ones derived from Easter', () => {
    const byId = Object.fromEntries(brazilianHolidays(2026).map((holiday) => [holiday.id, holiday]));

    expect(byId.goodFriday?.date).toBe('2026-04-03');
    expect(byId.carnivalMonday?.date).toBe('2026-02-16');
    expect(byId.corpusChristi?.date).toBe('2026-06-04');
    expect(byId.carnivalMonday?.optional).toBe(true);
    expect(byId.blackConsciousness?.date).toBe('2026-11-20');
    expect(brazilianHolidays(2023).some((holiday) => holiday.id === 'blackConsciousness')).toBe(false);
  });

  it('counts business days skipping weekends and holidays', () => {
    // Mon 2026-04-27 -> Fri 2026-05-01 (Labour Day): Tue, Wed, Thu only.
    expect(businessDaysBetween(date('2026-04-27'), date('2026-05-01'))).toBe(3);
    expect(businessDaysBetween(date('2026-05-01'), date('2026-04-27'))).toBe(-3);
    // Carnival is optional by default.
    expect(businessDaysBetween(date('2026-02-13'), date('2026-02-18'))).toBe(3);
    expect(businessDaysBetween(date('2026-02-13'), date('2026-02-18'), true)).toBe(1);
  });

  it('adds business days in both directions', () => {
    expect(toIsoDate(addBusinessDays(date('2026-04-30'), 1))).toBe('2026-05-04');
    expect(toIsoDate(addBusinessDays(date('2026-05-04'), -1))).toBe('2026-04-30');
    expect(toIsoDate(addBusinessDays(date('2026-12-24'), 2))).toBe('2026-12-29');
  });
});
