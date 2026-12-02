import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

import { GuestOnlyRoute, RequireAuth } from './components/RouteGuards';
import { AUTH_ROUTES } from './constants/routes';
import type { AuthStep } from './utils/auth-flow';

const ANY_SIGNED_IN: readonly AuthStep[] = [
  'change-password',
  'select-role',
  'select-entity',
  'ready',
];
const CONTEXT_STEPS: readonly AuthStep[] = ['select-role', 'select-entity', 'ready'];
const READY: readonly AuthStep[] = ['ready'];

/**
 * Routes of the "auth" feature, consumed only by src/app/router/route-config.ts.
 * Must be nested under `AuthBootstrap` (the app root does that).
 */
export const routes: RouteObject[] = [
  {
    Component: GuestOnlyRoute,
    children: [
      { path: AUTH_ROUTES.LOGIN, lazy: lazyRoute(() => import('./pages/LoginPage')) },
      {
        path: AUTH_ROUTES.FORGOT_PASSWORD,
        lazy: lazyRoute(() => import('./pages/ForgotPasswordPage')),
      },
    ],
  },
  {
    element: <RequireAuth allow={ANY_SIGNED_IN} />,
    children: [
      {
        path: AUTH_ROUTES.CHANGE_PASSWORD,
        lazy: lazyRoute(() => import('./pages/ChangePasswordPage')),
      },
    ],
  },
  {
    element: <RequireAuth allow={CONTEXT_STEPS} />,
    children: [
      {
        path: AUTH_ROUTES.SELECT_CONTEXT,
        lazy: lazyRoute(() => import('./pages/SelectContextPage')),
      },
    ],
  },
  {
    element: <RequireAuth allow={READY} />,
    children: [
      { path: AUTH_ROUTES.ACCOUNT, lazy: lazyRoute(() => import('./pages/AccountPage')) },
      { path: AUTH_ROUTES.SESSIONS, lazy: lazyRoute(() => import('./pages/SessionsPage')) },
    ],
  },
];
