import type {
  AttendanceBatchResult,
  AttendanceOutcome,
  AttendanceRecord,
  AttendanceStatus,
  SessionAttendance,
} from '@/features/academics';
import type { GroupMember } from '@/features/groups';

import type { StudentAttendanceWrite } from '../types/teacher-workspace.types';

/** One student on the attendance sheet. */
export interface AttendanceRow {
  studentId: string;
  /** The name from the roster; `null` for a former member (the API does not name them to a Teacher). */
  name: string | null;
  /** In the group now: only they can be included in a write (`ATTENDANCE_STUDENT_NOT_IN_GROUP`). */
  member: boolean;
  /** The API's record, or `null` while UNMARKED. */
  record: AttendanceRecord | null;
}

/** The Teacher's choices not saved yet, by student id. */
export type AttendanceDraft = Readonly<Record<string, AttendanceStatus>>;
/** Correction reasons typed so far, by student id. */
export type AttendanceReasons = Readonly<Record<string, string>>;

/**
 * The sheet: the group's current students in roster order (with their record,
 * if any), then anyone with a record in this session who has left the group
 * since (read only). Nobody is added or marked by the client.
 */
export function attendanceRows(
  roster: readonly GroupMember[],
  attendance: SessionAttendance,
): AttendanceRow[] {
  const records = new Map(attendance.students.map((record) => [record.subjectId, record]));
  const members = new Set(roster.map((member) => member.studentId));
  return [
    ...roster.map((member) => ({
      studentId: member.studentId,
      name: member.fullName,
      member: true,
      record: records.get(member.studentId) ?? null,
    })),
    ...attendance.students
      .filter((record) => !members.has(record.subjectId))
      .map((record) => ({ studentId: record.subjectId, name: null, member: false, record })),
  ];
}

export interface PendingWrite {
  studentId: string;
  status: AttendanceStatus;
  /** `correction` when a record exists with another status: the API requires a reason. */
  kind: 'first' | 'correction';
}

/**
 * What saving would send: every drafted status of a current member that
 * differs from the API's record. A choice equal to the record is no change
 * (the API would answer UNCHANGED), so it is not sent.
 */
export function pendingWrites(
  rows: readonly AttendanceRow[],
  draft: AttendanceDraft,
): PendingWrite[] {
  const writes: PendingWrite[] = [];
  for (const row of rows) {
    const status = draft[row.studentId];
    if (!row.member || status === undefined || status === row.record?.status) continue;
    writes.push({
      studentId: row.studentId,
      status,
      kind: row.record ? 'correction' : 'first',
    });
  }
  return writes;
}

/** Corrections whose reason is still empty after trimming (the API would refuse the whole batch). */
export function missingReasons(
  writes: readonly PendingWrite[],
  reasons: AttendanceReasons,
): string[] {
  return writes
    .filter(
      (write) => write.kind === 'correction' && (reasons[write.studentId] ?? '').trim() === '',
    )
    .map((write) => write.studentId);
}

/** The request records: a reason (trimmed) only on corrections, as the API expects. */
export function toWriteRecords(
  writes: readonly PendingWrite[],
  reasons: AttendanceReasons,
): StudentAttendanceWrite[] {
  return writes.map((write) =>
    write.kind === 'correction'
      ? {
          studentId: write.studentId,
          status: write.status,
          reason: (reasons[write.studentId] ?? '').trim(),
        }
      : { studentId: write.studentId, status: write.status },
  );
}

/**
 * "Mark the rest present": PRESENT for every current member without a record
 * and without a choice yet. Only an explicit action of the Teacher calls it;
 * nothing is marked by itself.
 */
export function draftRestPresent(
  rows: readonly AttendanceRow[],
  draft: AttendanceDraft,
): AttendanceDraft {
  const next: Record<string, AttendanceStatus> = { ...draft };
  for (const row of rows) {
    if (row.member && row.record === null && next[row.studentId] === undefined) {
      next[row.studentId] = 'PRESENT';
    }
  }
  return next;
}

/** How many results the API reports per outcome (for the confirmation). */
export function outcomeCounts(result: AttendanceBatchResult): Record<AttendanceOutcome, number> {
  const counts: Record<AttendanceOutcome, number> = { RECORDED: 0, CORRECTED: 0, UNCHANGED: 0 };
  for (const item of result.results) counts[item.outcome] += 1;
  return counts;
}
