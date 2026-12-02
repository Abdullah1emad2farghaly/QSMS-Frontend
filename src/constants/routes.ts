/**
 * Paths that more than one feature links to. Each feature still owns its own
 * route definitions; this only avoids features importing each other for a URL.
 */
export const SHARED_ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER_ORGANIZATION: '/register/organization',
  SUBMIT_SCHOOL: '/register/school',
} as const;
