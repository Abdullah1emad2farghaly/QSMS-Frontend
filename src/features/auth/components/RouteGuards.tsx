import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import { PageLoader } from '@/components/feedback';

import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { bootstrapSession } from '../services/session-manager';
import {
  destinationAfterAuth,
  pathForStep,
  sanitizeRedirect,
  type AuthStep,
} from '../utils/auth-flow';

/** Restores the stored session once, then renders the routes. */
export function AuthBootstrap() {
  const { status } = useAuth();

  useEffect(() => {
    void bootstrapSession();
  }, []);

  return status === 'initializing' ? <PageLoader /> : <Outlet />;
}

/** Sign-in and recovery screens: a signed-in user is sent on to where they were going. */
export function GuestOnlyRoute() {
  const { session, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();

  if (isAuthenticated && session) {
    const redirect = sanitizeRedirect(searchParams.get('redirect'));
    return <Navigate to={destinationAfterAuth(session, redirect)} replace />;
  }
  return <Outlet />;
}

interface RequireAuthProps {
  /** Steps of the auth flow this route may be shown in (see `getAuthStep`). */
  allow: readonly AuthStep[];
}

/**
 * Protected routes. Signed-out users go to sign-in (keeping the requested page);
 * signed-in users who still have to change their password or choose a role or
 * entity are sent to that step first.
 */
export function RequireAuth({ allow }: RequireAuthProps) {
  const { isAuthenticated, step } = useAuth();
  const location = useLocation();
  const requested = `${location.pathname}${location.search}`;

  if (!isAuthenticated || step === null) {
    return (
      <Navigate to={`${AUTH_ROUTES.LOGIN}?redirect=${encodeURIComponent(requested)}`} replace />
    );
  }

  if (!allow.includes(step)) {
    const target = pathForStep(step);
    const redirect = sanitizeRedirect(requested);
    const withRedirect =
      step !== 'ready' && redirect ? `${target}?redirect=${encodeURIComponent(redirect)}` : target;
    return <Navigate to={withRedirect} replace />;
  }

  return <Outlet />;
}
