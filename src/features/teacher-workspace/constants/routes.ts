const segment = (id: string) => encodeURIComponent(id);

export type TeacherGroupTab = 'students' | 'schedule' | 'sessions';

/**
 * Routes of the Teacher area, rendered inside the app shell. Which school the
 * area shows always comes from the session's ACTIVE entity, never from the URL:
 * ids in these paths only name a record, which the API checks.
 */
export const TEACHER_AREA_ROUTES = {
  HOME: '/teacher',
  /** The dashboard is the area's home. */
  DASHBOARD: '/teacher',
  /** The Teacher's ACTIVE groups at the active school. */
  GROUPS: '/teacher/groups',
  group: (groupId: string, tab: TeacherGroupTab = 'students') =>
    tab === 'students'
      ? `/teacher/groups/${segment(groupId)}`
      : `/teacher/groups/${segment(groupId)}?tab=${tab}`,
  /** A student of one of the Teacher's groups (the Teacher's view of the student). */
  student: (groupId: string, studentId: string) =>
    `/teacher/groups/${segment(groupId)}/students/${segment(studentId)}`,
  /** One class session of one of the Teacher's groups. */
  session: (groupId: string, sessionId: string) =>
    `/teacher/groups/${segment(groupId)}/sessions/${segment(sessionId)}`,
  /** The Teacher's weekly schedule at the active school. */
  SCHEDULE: '/teacher/schedule',
  /** The exams the Teacher is currently an examiner of, at the active school. */
  EXAMS: '/teacher/exams',
  /** One of those exams: what it is, and its target groups. */
  exam: (examId: string) => `/teacher/exams/${segment(examId)}`,
  /** One target group of an exam: its students, and recording their results. */
  examGroup: (examId: string, groupId: string) =>
    `/teacher/exams/${segment(examId)}/groups/${segment(groupId)}`,
  /** The Mushaf: its index (surahs, juz, hizb). */
  MUSHAF: '/teacher/mushaf',
  /**
   * A surah in the Mushaf, optionally at one of its ayahs (`?ayah=`, chosen);
   * with `until`, the ayahs from that one to `until` (possibly in a later
   * surah) are highlighted instead (`?from=&until=`), nothing chosen.
   */
  mushafSurah: (surah: number, ayah?: number, until?: { surah: number; ayah: number }) =>
    ayah === undefined
      ? `/teacher/mushaf/surahs/${surah}`
      : until === undefined
        ? `/teacher/mushaf/surahs/${surah}?ayah=${ayah}`
        : `/teacher/mushaf/surahs/${surah}?from=${ayah}&until=${until.surah}:${until.ayah}`,
  /** One of the Mushaf's 604 pages. */
  mushafPage: (page: number) => `/teacher/mushaf/pages/${page}`,
} as const;
