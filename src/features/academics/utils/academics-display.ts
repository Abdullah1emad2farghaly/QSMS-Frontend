import type { StatusTone } from '@/components/ui';

import type { AttendanceRecord, AttendanceStatus } from '../types/academics.types';

export const ATTENDANCE_TONE: Record<AttendanceStatus, StatusTone> = {
  PRESENT: 'success',
  ABSENT: 'danger',
};

/** A record whose status was changed after its first marking (the API keeps who and when). */
export function isCorrected(record: AttendanceRecord): boolean {
  return record.updatedAt !== record.recordedAt || record.updatedBy !== record.recordedBy;
}

/** Ids appearing in a list, once, in first-seen order. */
export function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** How long before the start a session opens, and how long after its scheduled end it stays writable. */
const OPENS_BEFORE_MS = 15 * 60_000;
const WRITABLE_AFTER_MS = 30 * 60_000;

/**
 * Whether a substitute can be assigned or removed now: from the session's
 * opening (15 minutes before the start) until 30 minutes after its scheduled
 * end, never for a cancelled session. The API decides again
 * (`CLASS_SESSION_SUBSTITUTE_WINDOW_CLOSED`); this only avoids offering what
 * it would refuse.
 */
export function substituteWindow(
  session: { status: string; scheduledStart: string; scheduledEnd: string },
  now: number,
): { state: 'cancelled' | 'notYet' | 'open' | 'closed'; from: Date; until: Date } {
  const from = new Date(Date.parse(session.scheduledStart) - OPENS_BEFORE_MS);
  const until = new Date(Date.parse(session.scheduledEnd) + WRITABLE_AFTER_MS);
  const state =
    session.status === 'CANCELLED'
      ? 'cancelled'
      : now < from.getTime()
        ? 'notYet'
        : now > until.getTime()
          ? 'closed'
          : 'open';
  return { state, from, until };
}
