import type { ClassSession } from '@/features/groups';
import { hasErrorCode } from '@/lib/axios';

/**
 * The caller's part in a session (0.82.0 substitutes): its group's own Teacher
 * (`teacher`), the substitute a School Manager assigned to it (`substitute`),
 * the group's Teacher while a substitute covers it (`replaced`), or nobody
 * (`other`). `teacherId` is `GET /teachers/me` → `id`.
 */
export type SessionRole = 'teacher' | 'substitute' | 'replaced' | 'other';

export function sessionRoleOf(
  session: Pick<ClassSession, 'teacherId' | 'substituteTeacherId'>,
  teacherId: string | null,
): SessionRole {
  if (teacherId === null) return 'other';
  if (session.substituteTeacherId === teacherId) return 'substitute';
  if (session.teacherId !== teacherId) return 'other';
  return session.substituteTeacherId ? 'replaced' : 'teacher';
}

/**
 * Who records the session's attendance, memorization, revision and
 * evaluations: its substitute while one is assigned, otherwise the group's Teacher.
 */
export const actsForSession = (role: SessionRole) => role === 'teacher' || role === 'substitute';

/**
 * Whether the cancel action is offered, following `POST /sessions/{id}/cancel`:
 * only an OPEN or IN_PROGRESS session, and only by the Teacher assigned to it
 * (`session.teacherId` is the Teacher record, `GET /teachers/me` → `id`).
 * The API decides again; this only avoids offering what it would refuse.
 */
export function canCancelSession(session: ClassSession, teacherId: string | null): boolean {
  return (
    teacherId !== null &&
    session.teacherId === teacherId &&
    (session.status === 'OPEN' || session.status === 'IN_PROGRESS')
  );
}

/**
 * A record of the Teacher area that cannot be shown: unknown, malformed id, or
 * refused (`ACCESS_DENIED` covers groups that are not the caller's, ARCHIVED
 * groups and students outside their groups).
 */
export function isRecordUnavailable(error: unknown): boolean {
  return hasErrorCode(
    error,
    'ACCESS_DENIED',
    'VALIDATION_FAILED',
    'GROUP_NOT_FOUND',
    'STUDENT_NOT_FOUND',
    'CLASS_SESSION_NOT_FOUND',
  );
}

/** Errors of the cancel request that belong to the reason field. */
export function isCancelReasonError(error: unknown): boolean {
  return hasErrorCode(
    error,
    'CLASS_SESSION_CANCEL_REASON_REQUIRED',
    'CLASS_SESSION_CANCEL_REASON_TOO_LONG',
    'VALIDATION_FAILED',
  );
}

const WALL_CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Minutes from `start` to `end` (`HH:MM`, same day); 0 when either is malformed or not in order. */
export function slotMinutes(start: string, end: string): number {
  const from = WALL_CLOCK.exec(start);
  const to = WALL_CLOCK.exec(end);
  if (!from || !to) return 0;
  const minutes = Number(to[1]) * 60 + Number(to[2]) - (Number(from[1]) * 60 + Number(from[2]));
  return Math.max(0, minutes);
}
