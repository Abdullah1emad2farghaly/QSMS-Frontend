/**
 * Routes of the Organization Manager area, rendered inside the app shell.
 * The area's route map lives here so its pages can link to each other; each
 * feature registers its own pages (e.g. `features/schools/routes.tsx`).
 */
export const ORGANIZATION_ROUTES = {
  HOME: '/org',
  /** The dashboard is the area's home. */
  DASHBOARD: '/org',
  PROFILE: '/org/organization',
  SCHOOLS: '/org/schools',
  SCHOOL_NEW: '/org/schools/new',
  school: (schoolId: string) => `/org/schools/${encodeURIComponent(schoolId)}`,
  SCHOOL_REQUESTS: '/org/school-requests',
  REGION_MANAGERS: '/org/region-managers',
  REPORTS: '/org/reports',
  ACTIVITY_LOG: '/org/activity-log',
  /** Review page of one school request (a PENDING school). */
  schoolRequest: (schoolId: string) => `/org/school-requests/${encodeURIComponent(schoolId)}`,
} as const;
