/** Locale-aware date/time and relative-time formatting (uses the UI language). */

export function formatDateTime(isoDate: string, language: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
    date,
  );
}

const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** "3 hours ago", "in 2 days"; under a minute reads as "now". */
export function formatRelativeTime(isoDate: string, language: string, now = Date.now()): string {
  const time = Date.parse(isoDate);
  if (Number.isNaN(time)) return isoDate;

  const seconds = Math.round((time - now) / 1000);
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });

  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= unitSeconds) {
      return formatter.format(Math.round(seconds / unitSeconds), unit);
    }
  }
  return formatter.format(0, 'second');
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A calendar date from the API (`YYYY-MM-DD`, e.g. a business date), written
 * out in full ("Tuesday, 1 December 2026") or `medium` ("1 Dec 2026"). It is a
 * date, not an instant, so it is never shifted into the browser's timezone.
 */
export function formatCalendarDate(
  value: string,
  language: string,
  dateStyle: 'full' | 'medium' = 'full',
): string {
  const match = CALENDAR_DATE.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle, timeZone: 'UTC' }).format(date);
}

/** True for a real calendar date written `YYYY-MM-DD` (not 2026-02-30). */
export function isCalendarDate(value: string): boolean {
  const match = CALENDAR_DATE.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
}

/**
 * The time of an instant as read in `timeZone` (an IANA zone the API names,
 * e.g. `Africa/Cairo`), with the zone's short name ("10:00 AM GMT+2"); never
 * the browser's own timezone. An unknown zone falls back to UTC, labelled as such.
 */
export function formatTimeInZone(
  isoDate: string,
  language: string,
  timeZone: string,
  { zoneName = true }: { zoneName?: boolean } = {},
): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const options: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
    ...(zoneName ? { timeZoneName: 'short' as const } : {}),
  };
  try {
    return new Intl.DateTimeFormat(language, { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(date);
  }
}

/** Date only ("30 Nov 2026"), for lists where the time adds nothing. */
export function formatDate(isoDate: string, language: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(date);
}

const WALL_CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * A wall-clock time from the API (`HH:MM`, 24-hour, no zone: e.g. a schedule
 * slot) in the UI language ("6:00 PM", "٦:٠٠ م"). Never converted to any zone.
 */
export function formatWallClock(value: string, language: string): string {
  const match = WALL_CLOCK.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2])));
  return new Intl.DateTimeFormat(language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}
