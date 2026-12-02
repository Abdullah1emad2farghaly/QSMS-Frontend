import { z } from 'zod';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { safeStorage } from '@/utils/storage';

import { ENTITY_KINDS, type AuthSession } from '../types/auth.types';

/*
 * Where the session lives, and why.
 *
 * The API defines a body-based refresh token (`POST /auth/refresh { refreshToken }`):
 * there is no HttpOnly cookie option, so the client must keep the refresh token
 * itself to restore a session after a reload. It is stored in localStorage
 * (shared by tabs, survives restarts) together with the short-lived access token,
 * so every tab uses one rotation chain instead of racing on a single-use token
 * (a reused refresh token revokes the session: `REFRESH_TOKEN_REUSED`).
 *
 * Trade-off: anything in localStorage is readable by script running on this
 * origin, so XSS protection (no `dangerouslySetInnerHTML`, a strict CSP at
 * deployment) is essential. Logout and every terminal auth failure clear it.
 */

const entitySchema = z.object({
  id: z.string(),
  kind: z.enum(ENTITY_KINDS),
  organizationId: z.string().nullable(),
  administrativeUnitId: z.string().nullable(),
  // Added in API 0.72.1: sessions stored before that read as `null`.
  name: z.string().nullable().default(null),
});

const sessionSchema = z.object({
  accessToken: z.string().min(1),
  accessTokenExpiresAt: z.string(),
  refreshToken: z.string().min(1),
  refreshTokenExpiresAt: z.string(),
  user: z.object({
    id: z.string(),
    phone: z.string(),
    fullName: z.string().nullable().default(null),
  }),
  mustChangePassword: z.boolean(),
  roles: z.array(z.string()),
  activeRole: z.string().nullable(),
  schoolId: z.string().nullable(),
  entityKind: z.enum(ENTITY_KINDS).nullable(),
  activeEntity: entitySchema.nullable(),
  availableEntities: z.array(entitySchema),
  autoSelected: z.boolean(),
  selectionRequired: z.boolean(),
});

export const tokenStorage = {
  /** The stored session, or `null` when absent or unreadable (a corrupt entry is removed). */
  read(): AuthSession | null {
    const raw = safeStorage.get(STORAGE_KEYS.AUTH_SESSION);
    if (!raw) return null;

    try {
      const parsed = sessionSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // Fall through: not JSON.
    }

    safeStorage.remove(STORAGE_KEYS.AUTH_SESSION);
    return null;
  },

  write(session: AuthSession): void {
    safeStorage.set(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
  },

  clear(): void {
    safeStorage.remove(STORAGE_KEYS.AUTH_SESSION);
  },

  key: STORAGE_KEYS.AUTH_SESSION,
};
