import { addDays, daysUntil, fromIso, isIsoDate, nightsBetween, offsetLabel, relativeDays, stayError, timeInZone, toIso, formatRange } from './dates';

describe('dates', () => {
  it('validates ISO days', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('26-02-01')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
  it('round-trips a local date without shifting the day', () => {
    expect(toIso(fromIso('2026-03-29')!)).toBe('2026-03-29');
    expect(fromIso('nope')).toBeNull();
  });
  it('counts nights across a DST change', () => {
    expect(nightsBetween('2026-03-28', '2026-03-30')).toBe(2); // EU clocks change on 29 March
    expect(nightsBetween('2026-10-30', '2026-11-02')).toBe(3); // US clocks change on 1 November
    expect(nightsBetween('2026-12-31', '2027-01-02')).toBe(2);
  });
  it('never returns negative nights', () => {
    expect(nightsBetween('2026-05-10', '2026-05-08')).toBe(0);
    expect(nightsBetween('bad', '2026-05-08')).toBe(0);
  });
  it('adds days across month and year ends and leap days', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('counts days until a date', () => {
    expect(daysUntil('2026-06-10', '2026-06-01')).toBe(9);
    expect(daysUntil('2026-06-01', '2026-06-10')).toBe(-9);
  });
  it('formats a range with Intl', () => {
    expect(formatRange('2026-12-12', '2026-12-15')).toContain('Dec');
    expect(formatRange('2026-12-12', '2026-12-15')).toContain('2026');
  });
  it('formats relative days', () => {
    expect(relativeDays(1)).toBe('tomorrow');
    expect(relativeDays(0)).toBe('today');
    expect(relativeDays(14)).toBe('in 14 days');
  });
  it('reads time and offset in a hotel time zone, with DST', () => {
    const winter = new Date('2026-01-15T12:00:00Z'), summer = new Date('2026-07-15T12:00:00Z');
    expect(timeInZone('Europe/Paris', winter)).toBe('13:00');
    expect(timeInZone('Europe/Paris', summer)).toBe('14:00');
    expect(offsetLabel('Europe/Paris', winter)).toBe('UTC+1');
    expect(offsetLabel('Europe/Paris', summer)).toBe('UTC+2');
    expect(timeInZone('Not/AZone', winter)).toBe('');
    expect(timeInZone(undefined, winter)).toBe('');
  });
  it('validates stays', () => {
    expect(stayError('2026-06-10', '2026-06-12', '2026-06-01')).toBe('');
    expect(stayError('2026-05-30', '2026-06-02', '2026-06-01')).toMatch(/past/);
    expect(stayError('2026-06-10', '2026-06-10', '2026-06-01')).toMatch(/after/);
    expect(stayError('2026-06-10', '2026-08-10', '2026-06-01')).toMatch(/30 nights/);
    expect(stayError('x', 'y', '2026-06-01')).toMatch(/valid/);
  });
});
