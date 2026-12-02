import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { authApi } from '../api/auth.api';
import { authKeys } from '../constants/query-keys';
import {
  applySessionContext,
  clearSession,
  establishSession,
  markPasswordChanged,
  signOut,
  signOutEverywhere,
} from '../services/session-manager';
import type { ActiveRoleResult, ChangePasswordRequest, LoginRequest } from '../types/auth.types';

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginRequest) => authApi.login(body),
    onSuccess: establishSession,
  });
}

export function useLogout() {
  return useMutation({ mutationFn: signOut });
}

export function useLogoutAll() {
  return useMutation({ mutationFn: signOutEverywhere });
}

interface SwitchOptions {
  /**
   * Runs in the same tick as the confirmed context is applied, so a navigation
   * started here is batched with the new session (no render of the old page
   * under the new role). Prefer this over `mutate(…, { onSuccess })`, which
   * TanStack Query calls a tick later.
   */
  onSwitched?: (result: ActiveRoleResult) => void;
}

/** `POST /auth/switch-role`; the session changes only after the backend confirms. */
export function useSwitchRole({ onSwitched }: SwitchOptions = {}) {
  return useMutation({
    mutationFn: (role: string) => authApi.switchRole(role),
    onSuccess: (result) => {
      applySessionContext(result);
      onSwitched?.(result);
    },
  });
}

/** `POST /auth/switch-entity`; the session changes only after the backend confirms. */
export function useSwitchEntity({ onSwitched }: SwitchOptions = {}) {
  return useMutation({
    mutationFn: (entityId: string) => authApi.switchEntity(entityId),
    onSuccess: (result) => {
      applySessionContext(result);
      onSwitched?.(result);
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ChangePasswordRequest) => authApi.changePassword(body),
    onSuccess: () => {
      markPasswordChanged();
      // Every other session was revoked by the backend.
      void queryClient.invalidateQueries({ queryKey: authKeys.sessions() });
    },
  });
}

/** "My devices": the caller's active sessions (at most 3). */
export function useSessions() {
  return useQuery({
    queryKey: authKeys.sessions(),
    queryFn: authApi.listSessions,
    staleTime: 0,
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId }: { sessionId: string; isCurrent: boolean }) =>
      authApi.revokeSession(sessionId),
    onSuccess: (_data, { isCurrent }) => {
      // Revoking the current device is a logout.
      if (isCurrent) clearSession('logout');
      else void queryClient.invalidateQueries({ queryKey: authKeys.sessions() });
    },
  });
}

export function useRequestRecovery() {
  return useMutation({ mutationFn: (phone: string) => authApi.requestRecovery(phone) });
}

export function useVerifyRecovery() {
  return useMutation({
    mutationFn: ({ phone, otp }: { phone: string; otp: string }) =>
      authApi.verifyRecovery(phone, otp),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ resetToken, newPassword }: { resetToken: string; newPassword: string }) =>
      authApi.resetPassword(resetToken, newPassword),
  });
}
