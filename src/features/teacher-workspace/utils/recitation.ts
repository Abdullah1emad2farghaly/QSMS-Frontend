/**
 * A session's recitation (memorization and revision) on the Teacher's session
 * page: when each write is allowed, the students' rows, and the draft of what
 * the Teacher has not saved yet. Nothing here decides a range or whether it
 * matches an assignment: the API does.
 */
import type { SessionRecitation, StudyRecord } from '@/features/academics';
import type { ClassSession, GroupMember } from '@/features/groups';
import type { Gps } from '@/features/public-creation';

import type { TeacherStudyKind } from '../types/study-kit.types';
import type {
  DefineRecitationAssignmentsRequest,
  RangeRequest,
  RecordRecitationRequest,
  RevisionRangeRequest,
} from '../types/teacher-workspace.types';

const MINUTE = 60_000;
/** Corrections stay possible until 30 minutes after the SCHEDULED end (`*_CORRECTION_WINDOW_CLOSED` after). */
export const CORRECTION_GRACE_MS = 30 * MINUTE;

/**
 * What Swagger 0.85.0 allows now, by the session's status and SCHEDULED end:
 * - `record`: new records, from the opening (15 minutes before the start, the
 *   session is OPEN) through the scheduled end (IN_PROGRESS);
 * - `correct`: corrections of this session's records, until 30 minutes after
 *   the scheduled end;
 * - `assign`: the next session's assignments, only while IN_PROGRESS.
 * A cancelled session allows nothing.
 */
export interface RecitationWindow {
  record: boolean;
  correct: boolean;
  assign: boolean;
  /** When corrections close (ISO), for the notes. */
  correctUntil: string;
}

export function recitationWindow(
  session: Pick<ClassSession, 'status' | 'scheduledEnd'>,
  nowMs: number,
): RecitationWindow {
  const correctUntilMs = Date.parse(session.scheduledEnd) + CORRECTION_GRACE_MS;
  const correctUntil = new Date(correctUntilMs).toISOString();
  const { status } = session;
  if (status === 'CANCELLED' || status === 'SCHEDULED') {
    return { record: false, correct: false, assign: false, correctUntil };
  }
  return {
    record: status === 'OPEN' || status === 'IN_PROGRESS',
    correct: nowMs <= correctUntilMs,
    assign: status === 'IN_PROGRESS',
    correctUntil,
  };
}

/** One student of the recitation sheet. */
export interface RecitationRow {
  studentId: string;
  /** From the roster; `null` for a former member (not named to a Teacher). */
  name: string | null;
  /** In the group now: only they can be recorded (`…_STUDENT_NOT_IN_GROUP`). */
  member: boolean;
  /** Their records in this session, oldest first, per kind. */
  memorization: StudyRecord[];
  revision: StudyRecord[];
}

/** Current members in roster order, then anyone with a record here who left the group since. */
export function recitationRows(
  roster: readonly GroupMember[],
  recitation: Pick<SessionRecitation, 'memorization' | 'revision'>,
): RecitationRow[] {
  const recordsOf = (records: readonly StudyRecord[], studentId: string) =>
    records
      .filter((record) => record.studentId === studentId)
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const members = new Set(roster.map((member) => member.studentId));
  const recorded = [...recitation.memorization.records, ...recitation.revision.records];
  const formers = [...new Set(recorded.map((record) => record.studentId))].filter(
    (studentId) => !members.has(studentId),
  );
  const row = (studentId: string, name: string | null, member: boolean): RecitationRow => ({
    studentId,
    name,
    member,
    memorization: recordsOf(recitation.memorization.records, studentId),
    revision: recordsOf(recitation.revision.records, studentId),
  });
  return [
    ...roster.map((member) => row(member.studentId, member.fullName, true)),
    ...formers.map((studentId) => row(studentId, null, false)),
  ];
}

// ---------------------------------------------------------------- the draft

/** The range a Teacher enters for each kind. */
export interface RangeOf {
  memorization: RangeRequest;
  revision: RevisionRangeRequest;
}

/** One unsaved entry: the assignment resent as it was entered, or another range. */
export interface Staged<TRange> {
  source: 'assigned' | 'other';
  range: TRange;
}

/**
 * What the Teacher has staged and not saved, per kind, by key: a student id
 * for records; for the next session's assignments, a student id, or `''` for
 * the ONE shared assignment of a GROUP-mode group.
 */
export interface RecitationDraft {
  memorization: ReadonlyMap<string, Staged<RangeRequest>>;
  revision: ReadonlyMap<string, Staged<RevisionRangeRequest>>;
}

export const EMPTY_DRAFT: RecitationDraft = { memorization: new Map(), revision: new Map() };

/** The draft with one entry set (or removed with `null`); the draft itself is never changed. */
export function withStaged<K extends TeacherStudyKind>(
  draft: RecitationDraft,
  kind: K,
  key: string,
  entry: Staged<RangeOf[K]> | null,
): RecitationDraft {
  const next = new Map<string, Staged<RangeOf[K]>>(
    draft[kind] as ReadonlyMap<string, Staged<RangeOf[K]>>,
  );
  if (entry === null) next.delete(key);
  else next.set(key, entry);
  return { ...draft, [kind]: next };
}

export function draftCounts(draft: RecitationDraft) {
  const memorization = draft.memorization.size;
  const revision = draft.revision.size;
  return { memorization, revision, total: memorization + revision };
}

/**
 * `POST /recitation/sessions/{id}/records`: ONE GPS reading for both parts;
 * a part with nothing staged is not sent.
 */
export function recordRequest(draft: RecitationDraft, gps: Gps): RecordRecitationRequest {
  const part = <T>(entries: ReadonlyMap<string, Staged<T>>) =>
    [...entries].map(([studentId, entry]) => ({ studentId, range: entry.range }));
  return {
    gps,
    ...(draft.memorization.size > 0 ? { memorization: part(draft.memorization) } : {}),
    ...(draft.revision.size > 0 ? { revision: part(draft.revision) } : {}),
  };
}

/**
 * `POST /recitation/sessions/{id}/assignments`: the shared assignment of a
 * GROUP-mode group is sent without `studentId`; a part with nothing staged is
 * not sent.
 */
export function assignmentsRequest(draft: RecitationDraft): DefineRecitationAssignmentsRequest {
  const part = <T>(entries: ReadonlyMap<string, Staged<T>>) =>
    [...entries].map(([key, entry]) =>
      key === '' ? { range: entry.range } : { studentId: key, range: entry.range },
    );
  return {
    ...(draft.memorization.size > 0 ? { memorization: part(draft.memorization) } : {}),
    ...(draft.revision.size > 0 ? { revision: part(draft.revision) } : {}),
  };
}
