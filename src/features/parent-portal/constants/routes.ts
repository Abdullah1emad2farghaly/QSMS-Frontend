const segment = (id: string) => encodeURIComponent(id);

/**
 * Routes of the Parent area, rendered inside the app shell. The Parent acts
 * in no entity: every page is about the caller's own Parent record and
 * children, which the API checks against the access token.
 */
export const PARENT_AREA_ROUTES = {
  HOME: '/parent',
  /** The dashboard is the area's home. */
  DASHBOARD: '/parent',
  /** The scheduled exams of the schools where the caller has children. */
  EXAMS: '/parent/exams',
  /** The caller's own Parent report: every child, for a period. */
  REPORTS: '/parent/reports',
  /** The STUDENT report of one of the caller's children. */
  childReport: (studentId: string) => `/parent/reports/children/${segment(studentId)}`,
  /** 0.91.0: one of the caller's children, session by session. */
  childSessions: (studentId: string) => `/parent/reports/children/${segment(studentId)}/sessions`,
  /** One of the caller's children: details, current group and its weekly schedule. */
  child: (studentId: string) => `/parent/children/${segment(studentId)}`,
} as const;
