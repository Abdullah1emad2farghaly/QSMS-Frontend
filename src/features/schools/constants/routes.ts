const segment = (id: string) => encodeURIComponent(id);

/**
 * Routes of the School Manager area, rendered inside the app shell. Which
 * school the area shows always comes from the session's ACTIVE entity, never
 * from the URL: ids in these paths only name a record, which the API checks.
 */
export const SCHOOL_AREA_ROUTES = {
  HOME: '/school',
  /** The dashboard is the area's home. */
  DASHBOARD: '/school',
  STUDENTS: '/school/students',
  STUDENT_NEW: '/school/students/new',
  student: (studentId: string) => `/school/students/${segment(studentId)}`,
  /** The student's attendance and academic record (memorization, revision, evaluations). */
  studentRecord: (studentId: string) => `/school/students/${segment(studentId)}/record`,
  /** Registration with the parent already chosen (from the parent's page). */
  studentNewForParent: (parentId: string) => `/school/students/new?parent=${segment(parentId)}`,
  PARENTS: '/school/parents',
  PARENT_NEW: '/school/parents/new',
  parent: (parentId: string) => `/school/parents/${segment(parentId)}`,
  GROUPS: '/school/groups',
  GROUP_NEW: '/school/groups/new',
  group: (groupId: string) => `/school/groups/${segment(groupId)}`,
  /** One class session of a group: its attendance and academic records. */
  session: (groupId: string, sessionId: string) =>
    `/school/groups/${segment(groupId)}/sessions/${segment(sessionId)}`,
  EXAMS: '/school/exams',
  EXAM_NEW: '/school/exams/new',
  exam: (examId: string) => `/school/exams/${segment(examId)}`,
  /** Subscriptions & payments (the billing pages are named in the billing feature). */
  BILLING: '/school/billing',
  /** Reports of the active school (the report pages are named in the school-reports feature). */
  REPORTS: '/school/reports',
  /**
   * The report of ONE student, group, teacher or parent of the active school
   * (detail pages link here without depending on the reports feature).
   */
  reportOn: (kind: 'student' | 'group' | 'teacher' | 'parent', id: string) =>
    `/school/reports/${kind}?${kind}Id=${segment(id)}`,
  /** Excel import: upload a workbook, then review and confirm its preview. */
  IMPORT: '/school/import',
  /** The audit trail of the active school. */
  ACTIVITY: '/school/activity',
  TEACHERS: '/school/teachers',
  TEACHER_NEW: '/school/teachers/new',
  teacher: (teacherId: string) => `/school/teachers/${segment(teacherId)}`,
} as const;
