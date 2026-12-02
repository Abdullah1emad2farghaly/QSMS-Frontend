import { useAuthStore, type AuthStatus } from '../stores/auth.store';
import type { AuthSession, SignOutReason } from '../types/auth.types';
import { getAuthStep, type AuthStep } from '../utils/auth-flow';

export interface UseAuthResult {
  status: AuthStatus;
  session: AuthSession | null;
  isAuthenticated: boolean;
  /** `null` when signed out. */
  step: AuthStep | null;
  signOutReason: SignOutReason | null;
}

/** Read-only view of the authentication state. */
export function useAuth(): UseAuthResult {
  const status = useAuthStore((state) => state.status);
  const session = useAuthStore((state) => state.session);
  const signOutReason = useAuthStore((state) => state.signOutReason);
  const isAuthenticated = status === 'authenticated' && session !== null;

  return {
    status,
    session,
    isAuthenticated,
    step: status === 'authenticated' && session ? getAuthStep(session) : null,
    signOutReason,
  };
}
