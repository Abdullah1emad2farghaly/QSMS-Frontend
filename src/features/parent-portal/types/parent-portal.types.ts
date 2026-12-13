import type { ExamStatus } from '@/features/exams';

/**
 * Types of the Parent's own reads that no other feature describes. Field
 * names and nullability follow Swagger.
 */

/**
 * `GroupParentView`: what `GET /groups/{id}` gives the PARENT of a student in
 * the group (an ACTIVE group that holds one of their children now): its name
 * and the Teacher's name only.
 */
export interface GroupParentView {
  id: string;
  schoolId: string;
  name: string;
  /** Null when the group has no Teacher. */
  teacherName: string | null;
}

/**
 * `ExamSchedule`: an exam of a school where the caller has children, as
 * `GET /exams/schedule` gives it to a Parent: when, for which school, the
 * status, and whether it is for the whole school. Nothing about its target
 * groups, examiners or other students.
 */
export interface ExamSchedule {
  id: string;
  schoolId: string;
  /** Never DRAFT for a Parent: drafts and deleted exams are not listed. */
  status: ExamStatus;
  wholeSchool: boolean;
  startAt: string;
  endAt: string | null;
  /** 0.83.0: whether the School Manager approved the results (the children's scores are then shown). */
  resultsApproved: boolean;
}
