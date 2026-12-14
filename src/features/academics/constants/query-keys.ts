import type { HistoryParams, StudyKind } from '../types/academics.types';

/**
 * Every key starts with the ACTIVE school id (switching also clears the whole
 * cache). A session's records sit under its `session` key and a student's
 * history under its `student` key, so either can be refreshed at once.
 */
export const academicKeys = {
  all: (schoolId: string) => ['academics', schoolId] as const,
  session: (schoolId: string, sessionId: string) =>
    ['academics', schoolId, 'session', sessionId] as const,
  sessionAttendance: (schoolId: string, sessionId: string) =>
    ['academics', schoolId, 'session', sessionId, 'attendance'] as const,
  /** `GET /recitation/sessions/{id}`: memorization and revision, read once for both. */
  sessionRecitation: (schoolId: string, sessionId: string) =>
    ['academics', schoolId, 'session', sessionId, 'recitation'] as const,
  sessionEvaluations: (schoolId: string, sessionId: string) =>
    ['academics', schoolId, 'session', sessionId, 'evaluations'] as const,
  student: (schoolId: string, studentId: string) =>
    ['academics', schoolId, 'student', studentId] as const,
  studentAttendance: (schoolId: string, studentId: string, params?: HistoryParams) =>
    params
      ? (['academics', schoolId, 'student', studentId, 'attendance', params] as const)
      : (['academics', schoolId, 'student', studentId, 'attendance'] as const),
  studentStudy: (schoolId: string, studentId: string, kind: StudyKind, params: HistoryParams) =>
    ['academics', schoolId, 'student', studentId, kind, params] as const,
  studentEvaluations: (schoolId: string, studentId: string, params: HistoryParams) =>
    ['academics', schoolId, 'student', studentId, 'evaluations', params] as const,
};
