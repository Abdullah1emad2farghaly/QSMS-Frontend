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
} as const;
