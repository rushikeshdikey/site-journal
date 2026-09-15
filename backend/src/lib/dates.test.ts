import { describe, expect, it } from 'vitest';
import { formatISODate, parseISODate, startOfISOWeek } from './dates.js';

describe('date helpers', () => {
  it('parses YYYY-MM-DD as UTC midnight', () => {
    const d = parseISODate('2026-09-15');
    expect(d.toISOString()).toBe('2026-09-15T00:00:00.000Z');
  });

  it('rejects invalid dates', () => {
    expect(() => parseISODate('2026-13-01')).toThrow();
    expect(() => parseISODate('bogus')).toThrow();
  });

  it('formats back to YYYY-MM-DD', () => {
    expect(formatISODate(new Date('2026-09-15T00:00:00Z'))).toBe('2026-09-15');
  });

  it('computes Monday-of-ISO-week', () => {
    // 2026-09-15 is a Tuesday → Monday is 2026-09-14
    expect(formatISODate(startOfISOWeek(parseISODate('2026-09-15')))).toBe('2026-09-14');
    // 2026-09-14 is a Monday → same day
    expect(formatISODate(startOfISOWeek(parseISODate('2026-09-14')))).toBe('2026-09-14');
    // 2026-09-20 is a Sunday → previous Monday 2026-09-14
    expect(formatISODate(startOfISOWeek(parseISODate('2026-09-20')))).toBe('2026-09-14');
  });
});
