import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import type { AuthSession, SignOutReason } from '../types/auth.types';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  /** `initializing` until the stored session has been restored (or ruled out). */
  status: AuthStatus;
  session: AuthSession | null;
  /** Set when the client ended the session; read by the sign-in screen. */
  signOutReason: SignOutReason | null;
}

/**
 * Authentication state. Written ONLY by `services/session-manager.ts`, which
 * also keeps storage and other tabs in sync. Components read it through the
 * hooks in `hooks/useAuth.ts`.
 */
export const useAuthStore = create<AuthState>()(
  devtools(
    (): AuthState => ({
      status: 'initializing',
      session: null,
      signOutReason: null,
    }),
    { name: 'auth', enabled: import.meta.env.DEV },
  ),
);
