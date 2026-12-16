import type { HistoryParams, StudyKind } from '@/features/academics';
import type { ExamSort } from '@/features/exams';

/**
 * Keys of the Parent area. The Parent acts in no entity, so every key starts
 * with the signed-in account's id: data read for one account never shows for
 * another (signing out and switching role also clear the whole cache).
 */
export const parentPortalKeys = {
  all: (userId: string) => ['parent-portal', userId] as const,
  /** `GET /parents/me`: the caller's own Parent profile. */
  profile: (userId: string) => ['parent-portal', userId, 'profile'] as const,
  /** Every page of `GET /students/mine`: the caller's own children. */
  children: (userId: string) => ['parent-portal', userId, 'children'] as const,
  /** `GET /students/{id}`: one of the caller's children. */
  child: (userId: string, studentId: string) =>
    ['parent-portal', userId, 'child', studentId] as const,
  /** `GET /groups/{id}` (the Parent's view: name and Teacher's name). */
  group: (userId: string, groupId: string) => ['parent-portal', userId, 'group', groupId] as const,
  /** One page of `GET /attendance/students/{id}`. */
  childAttendance: (userId: string, studentId: string, params: HistoryParams) =>
    ['parent-portal', userId, 'child', studentId, 'attendance', params] as const,
  /** One page of `GET /memorization/students/{id}/records` or `GET /revision/students/{id}/records`. */
  childStudy: (userId: string, studentId: string, kind: StudyKind, params: HistoryParams) =>
    ['parent-portal', userId, 'child', studentId, kind, params] as const,
  /** One page of `GET /evaluations/students/{id}`. */
  childEvaluations: (userId: string, studentId: string, params: HistoryParams) =>
    ['parent-portal', userId, 'child', studentId, 'evaluations', params] as const,
  /** One page of `GET /exams/students/{id}`. */
  childExams: (userId: string, studentId: string, page: number, sort: ExamSort) =>
    ['parent-portal', userId, 'child', studentId, 'exams', page, sort] as const,
  /** One page of `GET /exams/schedule`. */
  examSchedule: (userId: string, page: number, sort: ExamSort) =>
    ['parent-portal', userId, 'exam-schedule', page, sort] as const,
  /**
   * `GET /reports/parent` (the caller's own), `GET /reports/student` or
   * `GET /reports/student/sessions` (0.91.0) with this exact query.
   */
  report: (
    userId: string,
    kind: 'parent' | 'student' | 'studentSessions',
    query: Record<string, string>,
  ) => ['parent-portal', userId, 'report', kind, query] as const,
  /** `GET /group-schedules/{id}/slots`. */
  groupSlots: (userId: string, groupId: string) =>
    ['parent-portal', userId, 'group', groupId, 'slots'] as const,
};

/** Page size of a child's histories (attendance and, later, the academic records). */
export const HISTORY_PAGE_SIZE = 20;
