import { Navigate } from 'react-router';

import { homeForSession } from '@/app/router/role-home';
import { AUTH_ROUTES, pathForStep, useAuth } from '@/features/auth';

/**
 * `/` has no page of its own: signed-out users sign in; signed-in users finish
 * their auth flow (password, role, entity) or land on their active role's home.
 */
export default function HomeRedirect() {
  const { session, step } = useAuth();

  if (!session || step === null) return <Navigate to={AUTH_ROUTES.LOGIN} replace />;
  if (step !== 'ready') return <Navigate to={pathForStep(step)} replace />;
  return <Navigate to={homeForSession(session)} replace />;
}
