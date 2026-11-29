import { formatOffset, fromZonedTime, isDaylightSaving, isValidZone, offsetMinutes, viewIn } from './timezones';

describe('time zones', () => {
  it('reads offsets, including daylight saving on both hemispheres', () => {
    expect(offsetMinutes(new Date('2026-11-29T13:00:00Z'), 'America/Sao_Paulo')).toBe(-180);
    expect(offsetMinutes(new Date('2026-07-01T12:00:00Z'), 'America/New_York')).toBe(-240);
    expect(offsetMinutes(new Date('2026-01-15T12:00:00Z'), 'America/New_York')).toBe(-300);
    expect(offsetMinutes(new Date('2026-06-01T12:00:00Z'), 'Asia/Kolkata')).toBe(330);
    expect(isDaylightSaving(new Date('2026-07-01T12:00:00Z'), 'America/New_York')).toBe(true);
    expect(isDaylightSaving(new Date('2026-01-15T12:00:00Z'), 'Australia/Sydney')).toBe(true);
    expect(isDaylightSaving(new Date('2026-07-01T12:00:00Z'), 'America/Sao_Paulo')).toBe(false);
  });

  it('converts a wall-clock time in one zone to the instant and to other zones', () => {
    const instant = fromZonedTime('2026-11-29', '22:30', 'America/Sao_Paulo');

    expect(instant?.toISOString()).toBe('2026-11-30T01:30:00.000Z');

    const tokyo = viewIn(instant as Date, 'Asia/Tokyo', 'America/Sao_Paulo');
    expect(tokyo).toMatchObject({ date: '2026-11-30', time: '10:30', difference: 12, dayShift: 1, dst: false });
    expect(viewIn(instant as Date, 'America/Los_Angeles', 'America/Sao_Paulo')).toMatchObject({
      time: '17:30',
      difference: -5,
      dayShift: 0,
    });
  });

  it('handles the hour right after a daylight-saving jump', () => {
    // 2026-03-08 02:30 does not exist in New York; the result lands on the same instant as 03:30 EDT.
    expect(fromZonedTime('2026-03-08', '03:30', 'America/New_York')?.toISOString()).toBe('2026-03-08T07:30:00.000Z');
  });

  it('rejects invalid input', () => {
    expect(isValidZone('Mars/Olympus')).toBe(false);
    expect(isValidZone('Europe/Lisbon')).toBe(true);
    expect(fromZonedTime('2026-11-29', '25:00', 'UTC')).toBeNull();
    expect(fromZonedTime('29/11/2026', '10:00', 'UTC')).toBeNull();
    expect(fromZonedTime('2026-11-29', '10:00', 'Nowhere/City')).toBeNull();
  });

  it('formats offsets', () => {
    expect(formatOffset(-180)).toBe('UTC-03:00');
    expect(formatOffset(330)).toBe('UTC+05:30');
    expect(formatOffset(0)).toBe('UTC+00:00');
  });
});
