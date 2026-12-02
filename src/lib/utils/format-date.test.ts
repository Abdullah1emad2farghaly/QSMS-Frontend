import { describe, expect, it } from 'vitest';

import { formatCalendarDate, formatTimeInZone, isCalendarDate } from './format-date';

describe('formatCalendarDate', () => {
  it('writes an API calendar date in full, without shifting it into another day', () => {
    expect(formatCalendarDate('2026-12-01', 'en')).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 11, 1)),
      ),
    );
    expect(formatCalendarDate('2026-12-01', 'en')).toContain('December');
    expect(formatCalendarDate('2026-12-01', 'en')).toContain('1');
  });

  it('has a shorter style for lists', () => {
    expect(formatCalendarDate('2026-10-18', 'en', 'medium')).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 9, 18)),
      ),
    );
  });

  it('returns anything that is not a calendar date unchanged', () => {
    expect(formatCalendarDate('not-a-date', 'en')).toBe('not-a-date');
  });
});

describe('formatTimeInZone', () => {
  it('reads the instant in the zone the API names, not the browser zone', () => {
    // 08:00 UTC is 10:00 in Cairo (UTC+2 in December).
    const cairo = formatTimeInZone('2026-12-01T08:00:00.000Z', 'en', 'Africa/Cairo');
    expect(cairo).toMatch(/^10:00\s?AM/);
    const utc = formatTimeInZone('2026-12-01T08:00:00.000Z', 'en', 'UTC');
    expect(utc).toMatch(/^8:00\s?AM/);
  });

  it('falls back to UTC for an unknown zone and says so', () => {
    expect(formatTimeInZone('2026-12-01T08:00:00.000Z', 'en', 'Not/AZone')).toMatch(
      /^8:00\s?AM\sUTC$/,
    );
  });

  it('returns an invalid instant unchanged', () => {
    expect(formatTimeInZone('nope', 'en', 'Africa/Cairo')).toBe('nope');
  });
});

describe('isCalendarDate', () => {
  it('accepts real YYYY-MM-DD dates only', () => {
    expect(isCalendarDate('2026-10-18')).toBe(true);
    expect(isCalendarDate('2024-02-29')).toBe(true);
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('2026-13-01')).toBe(false);
    expect(isCalendarDate('18/10/2026')).toBe(false);
    expect(isCalendarDate('')).toBe(false);
  });
});
