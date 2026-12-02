import { SHARED_ROUTES } from '@/constants/routes';

export const AUTH_ROUTES = {
  LOGIN: SHARED_ROUTES.LOGIN,
  FORGOT_PASSWORD: '/forgot-password',
  SELECT_CONTEXT: '/select-context',
  ACCOUNT: '/account',
  SESSIONS: '/account/sessions',
  CHANGE_PASSWORD: '/account/change-password',
} as const;
