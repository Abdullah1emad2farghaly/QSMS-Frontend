import { EXAM_TIME_ZONE } from '../types/exam.types';

/** `YYYY-MM-DDTHH:mm` (a `datetime-local` value) in the business zone. */
export type WallTime = string;

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function zoneParts(instant: number): number[] {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: EXAM_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');
  return [get('year'), get('month'), get('day'), get('hour'), get('minute')];
}

/** The zone's offset from UTC at an instant, in milliseconds (DST included). */
function offsetAt(instant: number): number {
  const [year = 1970, month = 1, day = 1, hour = 0, minute = 0] = zoneParts(instant);
  return Date.UTC(year, month - 1, day, hour, minute) - Math.floor(instant / 60_000) * 60_000;
}

/** A Cairo wall-clock time (`YYYY-MM-DDTHH:mm`) as a UTC ISO string; null when invalid. */
export function wallTimeToIso(value: WallTime): string | null {
  const match = WALL.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const asUtc = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
  // Two passes settle the offset around a DST change.
  let instant = asUtc - offsetAt(asUtc);
  instant = asUtc - offsetAt(instant);
  return new Date(instant).toISOString();
}

/** A UTC ISO string as the Cairo wall-clock time a `datetime-local` input shows. */
export function isoToWallTime(iso: string): WallTime {
  const [year = 1970, month = 1, day = 1, hour = 0, minute = 0] = zoneParts(Date.parse(iso));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(year)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

/** The Cairo calendar day of an instant (`YYYY-MM-DD`). */
export function cairoDate(iso: string): string {
  return isoToWallTime(iso).slice(0, 10);
}
