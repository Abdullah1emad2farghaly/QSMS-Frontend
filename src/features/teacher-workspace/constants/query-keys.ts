import type { GroupSessionParams, GroupStudentParams } from '../types/teacher-workspace.types';

/**
 * Keys of the Teacher area. Every key starts with the session's ACTIVE school
 * id, so data kept for one school never shows in another (a switch also clears
 * the whole cache). The `/…/mine` endpoints answer for every school of the
 * Teacher; what is cached under a key is already kept to that school.
 */
export const teacherWorkspaceKeys = {
  all: (schoolId: string) => ['teacher-workspace', schoolId] as const,
  /** `GET /teachers/me`: the caller's own profile. */
  profile: (schoolId: string) => ['teacher-workspace', schoolId, 'profile'] as const,
  /** `GET /groups/mine`, kept to the active school. */
  groups: (schoolId: string) => ['teacher-workspace', schoolId, 'groups'] as const,
  /** `GET /group-schedules/mine`, kept to the active school. */
  schedule: (schoolId: string) => ['teacher-workspace', schoolId, 'schedule'] as const,
  /** Every key of the Teacher's own sessions (`GET /sessions/mine`). */
  sessions: (schoolId: string) => ['teacher-workspace', schoolId, 'sessions'] as const,
  /** `GET /sessions/mine` of one business day (`YYYY-MM-DD`, Africa/Cairo), kept to the active school. */
  sessionsOn: (schoolId: string, date: string) =>
    ['teacher-workspace', schoolId, 'sessions', date] as const,

  /** Everything read about ONE group (`GET /groups/{id}` and what hangs from it). */
  group: (schoolId: string, groupId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId] as const,
  groupDetail: (schoolId: string, groupId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'detail'] as const,
  /** `GET /groups/{id}/students`, one page. */
  groupStudents: (schoolId: string, groupId: string, params: GroupStudentParams) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'students', params] as const,
  /** `GET /group-schedules/{id}/slots`. */
  groupSlots: (schoolId: string, groupId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'slots'] as const,
  /** Every page of `GET /sessions/groups/{id}`. */
  groupSessionLists: (schoolId: string, groupId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'sessions'] as const,
  groupSessions: (schoolId: string, groupId: string, params: GroupSessionParams) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'sessions', params] as const,
  /** `GET /sessions/{id}`, kept under its group. */
  session: (schoolId: string, groupId: string, sessionId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'session', sessionId] as const,
  /** `GET /attendance/sessions/{id}`, kept under its session. */
  attendance: (schoolId: string, groupId: string, sessionId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'session', sessionId, 'attendance'] as const,
  /** `GET /memorization/sessions/{id}`, kept under its session. */
  memorization: (schoolId: string, groupId: string, sessionId: string) =>
    [
      'teacher-workspace',
      schoolId,
      'group',
      groupId,
      'session',
      sessionId,
      'memorization',
    ] as const,
  /** `GET /revision/sessions/{id}`, kept under its session. */
  revision: (schoolId: string, groupId: string, sessionId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'session', sessionId, 'revision'] as const,
  /** `GET /evaluations/sessions/{id}`, kept under its session. */
  evaluations: (schoolId: string, groupId: string, sessionId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'session', sessionId, 'evaluations'] as const,
  /** Every page of `GET /exams/assigned`, kept to the active school. */
  exams: (schoolId: string) => ['teacher-workspace', schoolId, 'exams'] as const,
  /** `GET /exams/{id}`; its groups and pending students are kept under it. */
  exam: (schoolId: string, examId: string) =>
    ['teacher-workspace', schoolId, 'exam', examId] as const,
  examGroups: (schoolId: string, examId: string) =>
    ['teacher-workspace', schoolId, 'exam', examId, 'groups'] as const,
  /** Every page of one group's pending students. */
  examStudentLists: (schoolId: string, examId: string) =>
    ['teacher-workspace', schoolId, 'exam', examId, 'students'] as const,
  examStudents: (schoolId: string, examId: string, groupId: string, page: number) =>
    ['teacher-workspace', schoolId, 'exam', examId, 'students', groupId, page] as const,
  /** A block of `GET /memorization/ayahs` or `GET /revision/ayahs` (the same for every school). */
  selectionAyahs: (kind: 'memorization' | 'revision', block: number) =>
    ['teacher-workspace', 'selection-ayahs', kind, block] as const,
  /** Every student in the group now (every page of `GET /groups/{id}/students`): the attendance roster. */
  roster: (schoolId: string, groupId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'roster'] as const,
  /** `GET /students/{id}` (the Teacher's view), kept under the group it was opened from. */
  student: (schoolId: string, groupId: string, studentId: string) =>
    ['teacher-workspace', schoolId, 'group', groupId, 'student', studentId] as const,
};

/** Lists that show what is happening now refresh every minute while open. */
export const LIVE_REFRESH_MS = 60_000;

/** Page size of the group's students and sessions. */
export const GROUP_PAGE_SIZE = 20;
