import { Navigate, Outlet } from 'react-router';

import { homeForSession } from '@/app/router/role-home';
import { pathForStep, useAuth } from '@/features/auth';

/**
 * `/`: signed-out visitors see the landing page (the index route nested here,
 * `features/landing`); signed-in users finish their auth flow (password, role,
 * entity) or land on their active role's home.
 */
export default function HomeRedirect() {
  const { session, step } = useAuth();

  if (!session || step === null) return <Outlet />;
  if (step !== 'ready') return <Navigate to={pathForStep(step)} replace />;
  return <Navigate to={homeForSession(session)} replace />;
}
