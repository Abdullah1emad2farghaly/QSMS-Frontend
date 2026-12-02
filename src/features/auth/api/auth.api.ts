import { api } from '@/lib/api';

import type {
  ActiveRoleResult,
  AuthTokens,
  ChangePasswordRequest,
  DeviceSessionList,
  LoginRequest,
  PasswordRecoveryRequestResult,
  PasswordRecoveryVerifyResult,
} from '../types/auth.types';

/** Public endpoints must never carry (or refresh) a token. */
const PUBLIC = { skipAuth: true } as const;

/**
 * Authentication and Password recovery endpoints (Swagger tags "Authentication",
 * "Password recovery"). Paths are relative to `VITE_API_BASE_URL` (`…/api/v1`).
 */
export const authApi = {
  login: (body: LoginRequest) => api.post<AuthTokens>('/auth/login', body, PUBLIC),

  refresh: (refreshToken: string) =>
    api.post<AuthTokens>('/auth/refresh', { refreshToken }, PUBLIC),

  logout: () => api.postNoContent('/auth/logout'),

  logoutAll: () => api.postNoContent('/auth/logout-all'),

  switchRole: (role: string) => api.post<ActiveRoleResult>('/auth/switch-role', { role }),

  switchEntity: (entityId: string) =>
    api.post<ActiveRoleResult>('/auth/switch-entity', { entityId }),

  changePassword: (body: ChangePasswordRequest) => api.postNoContent('/auth/change-password', body),

  listSessions: () => api.get<DeviceSessionList>('/auth/sessions'),

  revokeSession: (sessionId: string) =>
    api.deleteNoContent(`/auth/sessions/${encodeURIComponent(sessionId)}`),

  requestRecovery: (phone: string) =>
    api.post<PasswordRecoveryRequestResult>('/auth/password-recovery/request', { phone }, PUBLIC),

  verifyRecovery: (phone: string, otp: string) =>
    api.post<PasswordRecoveryVerifyResult>(
      '/auth/password-recovery/verify',
      { phone, otp },
      PUBLIC,
    ),

  resetPassword: (resetToken: string, newPassword: string) =>
    api.postNoContent('/auth/password-recovery/reset', { resetToken, newPassword }, PUBLIC),
};
