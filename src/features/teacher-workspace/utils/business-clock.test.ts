import { describe, expect, it } from 'vitest';

import { businessMoment, businessTimeOf, partOfDay } from './business-clock';

describe('businessMoment', () => {
  it('reads an instant in Africa/Cairo, not in the browser zone', () => {
    // 2026-12-02 16:30 UTC is 18:30 in Cairo (UTC+2 in winter), a Wednesday.
    expect(businessMoment(Date.UTC(2026, 11, 2, 16, 30))).toEqual({
      date: '2026-12-02',
      dayOfWeek: 'WEDNESDAY',
      time: '18:30',
    });
  });

  it('rolls over to the next Cairo day before UTC does', () => {
    // 22:30 UTC on Friday is 00:30 on Saturday in Cairo.
    expect(businessMoment(Date.UTC(2026, 11, 4, 22, 30))).toEqual({
      date: '2026-12-05',
      dayOfWeek: 'SATURDAY',
      time: '00:30',
    });
  });

  it('follows daylight saving time (UTC+3 in summer)', () => {
    expect(businessMoment(Date.UTC(2026, 6, 15, 9, 0)).time).toBe('12:00');
  });

  it('reads another zone when one is given', () => {
    expect(businessMoment(Date.UTC(2026, 11, 2, 16, 30), 'UTC').time).toBe('16:30');
  });
});

describe('businessTimeOf', () => {
  it('is the Cairo wall clock of an API instant', () => {
    expect(businessTimeOf('2026-12-02T16:00:00.000Z')).toBe('18:00');
  });

  it('is empty for an invalid instant', () => {
    expect(businessTimeOf('not a date')).toBe('');
  });
});

describe('partOfDay', () => {
  it.each([
    ['05:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['16:59', 'afternoon'],
    ['17:00', 'evening'],
    ['23:30', 'evening'],
  ])('%s is %s', (time, expected) => {
    expect(partOfDay(time)).toBe(expected);
  });
});
