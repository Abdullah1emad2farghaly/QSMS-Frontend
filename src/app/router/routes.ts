/**
 * Application-level route paths. Feature paths live in each feature
 * (`features/<name>/constants/routes.ts`) and are registered through the
 * feature's `routes.ts`. Build dynamic URLs with React Router's `generatePath`.
 */
export const ROUTES = {
  HOME: '/',
  NOT_FOUND: '*',
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];
