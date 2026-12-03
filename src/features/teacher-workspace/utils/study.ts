/**
 * What memorization and revision share on the Teacher's session page: who an
 * assignment applies to, the rows of the records sheet, and what the API
 * says about each record. Nothing here decides a range or whether it matches.
 */
import type { SessionStudy, StudyAssignment, StudyRecord } from '@/features/academics';
import type { GroupMember } from '@/features/groups';

/** The group's learning mode decides who an assignment is for: everyone (shared) or one student. */
export type LearningMode = 'GROUP' | 'INDIVIDUAL';

/**
 * The ACTIVE assignment that applies to a student among `assignments`: the
 * shared one (`studentId` null) in a GROUP-mode group, the student's own in an
 * INDIVIDUAL group.
 */
export function assignmentFor(
  studentId: string,
  assignments: readonly StudyAssignment[],
  mode: LearningMode,
): StudyAssignment | null {
  return (
    assignments.find(
      (assignment) =>
        assignment.status === 'ACTIVE' &&
        (mode === 'GROUP' ? assignment.studentId === null : assignment.studentId === studentId),
    ) ?? null
  );
}

/** One student on the memorization sheet. */
export interface StudyRow {
  studentId: string;
  /** From the roster; `null` for a former member (not named to a Teacher). */
  name: string | null;
  /** In the group now: only they can be recorded (`…_STUDENT_NOT_IN_GROUP`). */
  member: boolean;
  /** Their records in this session, oldest first (a student may have several). */
  records: StudyRecord[];
}

/** Current members in roster order, then anyone with a record here who left the group since. */
export function studyRows(roster: readonly GroupMember[], study: SessionStudy): StudyRow[] {
  const recordsOf = (studentId: string) =>
    study.records
      .filter((record) => record.studentId === studentId)
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const members = new Set(roster.map((member) => member.studentId));
  const formers = [...new Set(study.records.map((record) => record.studentId))].filter(
    (studentId) => !members.has(studentId),
  );
  return [
    ...roster.map((member) => ({
      studentId: member.studentId,
      name: member.fullName,
      member: true,
      records: recordsOf(member.studentId),
    })),
    ...formers.map((studentId) => ({
      studentId,
      name: null,
      member: false,
      records: recordsOf(studentId),
    })),
  ];
}

/** Whether one of the records fulfils the assignment, as the API computed it (`matchesAssignment`). */
export function fulfilled(records: readonly StudyRecord[]): boolean {
  return records.some((record) => record.matchesAssignment === true);
}

/** A record whose range was corrected after it was created (the API keeps who and when). */
export function isCorrectedRecord(record: StudyRecord): boolean {
  return record.updatedAt !== record.recordedAt;
}
