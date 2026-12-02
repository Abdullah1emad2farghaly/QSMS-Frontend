import { SHARED_ROUTES } from '@/constants/routes';

import { AUTH_ROUTES } from '../constants/routes';
import type { AuthSession } from '../types/auth.types';

/**
 * What a signed-in session must do before it can use the application.
 * Order follows the backend: while a password change is pending every other
 * protected call (including switch-role) answers 403 PASSWORD_CHANGE_REQUIRED.
 */
export type AuthStep = 'change-password' | 'select-role' | 'select-entity' | 'ready';

export function getAuthStep(session: AuthSession): AuthStep {
  if (session.mustChangePassword) return 'change-password';
  // `activeRole` is null for accounts with several roles until one is chosen.
  if (session.activeRole === null) return 'select-role';
  // Several valid entities and none chosen yet.
  if (session.selectionRequired) return 'select-entity';
  // Entity-bound role without any valid entity: the user cannot proceed with this role.
  if (session.entityKind !== null && session.activeEntity === null) return 'select-entity';
  return 'ready';
}

export function pathForStep(step: AuthStep): string {
  switch (step) {
    case 'change-password':
      return AUTH_ROUTES.CHANGE_PASSWORD;
    case 'select-role':
    case 'select-entity':
      return AUTH_ROUTES.SELECT_CONTEXT;
    case 'ready':
      // The app decides the home of each role at `/` (app/pages/HomeRedirect).
      return SHARED_ROUTES.HOME;
  }
}

/** Accepts only same-origin, absolute in-app paths (no `//host`, no schemes) to prevent open redirects. */
export function sanitizeRedirect(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  const authOnly: readonly string[] = [AUTH_ROUTES.LOGIN, AUTH_ROUTES.FORGOT_PASSWORD];
  const pathname = value.split(/[?#]/)[0] ?? value;
  return authOnly.includes(pathname) ? null : value;
}

/** Where to go once the session is usable: the requested page, or the active role's home. */
export function destinationAfterAuth(session: AuthSession, redirect: string | null): string {
  const step = getAuthStep(session);
  if (step !== 'ready') {
    const target = pathForStep(step);
    return redirect ? `${target}?redirect=${encodeURIComponent(redirect)}` : target;
  }
  return redirect ?? SHARED_ROUTES.HOME;
}
