/**
 * Routes of the Teacher area, rendered inside the app shell. Which school the
 * area shows always comes from the session's ACTIVE entity, never from the URL.
 * Later Teacher phases add their pages here.
 */
export const TEACHER_AREA_ROUTES = {
  HOME: '/teacher',
  /** The dashboard is the area's home. */
  DASHBOARD: '/teacher',
} as const;
