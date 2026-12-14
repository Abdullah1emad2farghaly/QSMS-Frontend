/**
 * What memorization and revision share on the Teacher's session page: who an
 * assignment applies to and what the API says about each record (the rows of
 * the sheet are in `recitation.ts`). Nothing here decides a range or whether
 * it matches.
 */
import type { StudyAssignment, StudyRecord } from '@/features/academics';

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

/** Whether one of the records fulfils the assignment, as the API computed it (`matchesAssignment`). */
export function fulfilled(records: readonly StudyRecord[]): boolean {
  return records.some((record) => record.matchesAssignment === true);
}

/** A record whose range was corrected after it was created (the API keeps who and when). */
export function isCorrectedRecord(record: StudyRecord): boolean {
  return record.updatedAt !== record.recordedAt;
}
