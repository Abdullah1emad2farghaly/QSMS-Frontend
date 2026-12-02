import { BUSINESS_TIME_ZONE, type DayOfWeek } from '@/features/groups';

import type { BusinessMoment } from '../types/teacher-workspace.types';

const WEEKDAYS: Readonly<Record<string, DayOfWeek>> = {
  Saturday: 'SATURDAY',
  Sunday: 'SUNDAY',
  Monday: 'MONDAY',
  Tuesday: 'TUESDAY',
  Wednesday: 'WEDNESDAY',
  Thursday: 'THURSDAY',
  Friday: 'FRIDAY',
};

/**
 * An instant read in the business zone (default Africa/Cairo, DST included):
 * its calendar date, weekday and wall-clock time. Schedule slots, session
 * dates and "today" are all defined in that zone, never in the browser's.
 */
export function businessMoment(
  instant: number,
  timeZone: string = BUSINESS_TIME_ZONE,
): BusinessMoment {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  // Some engines write midnight as "24" even with h23.
  const hour = part('hour') === '24' ? '00' : part('hour');

  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    dayOfWeek: WEEKDAYS[part('weekday')] ?? 'SATURDAY',
    time: `${hour}:${part('minute')}`,
  };
}

/** The wall-clock `HH:MM` of an API instant in the business zone. */
export function businessTimeOf(isoDate: string, timeZone: string = BUSINESS_TIME_ZONE): string {
  const instant = Date.parse(isoDate);
  return Number.isNaN(instant) ? '' : businessMoment(instant, timeZone).time;
}

export type PartOfDay = 'morning' | 'afternoon' | 'evening';

/** For the greeting: before 12:00, before 17:00, then evening (business-zone wall clock). */
export function partOfDay(time: string): PartOfDay {
  if (time < '12:00') return 'morning';
  if (time < '17:00') return 'afternoon';
  return 'evening';
}
