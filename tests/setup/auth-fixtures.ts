import { STORAGE_KEYS } from '@/constants/storage-keys';
import type {
  ActiveRoleResult,
  AuthSession,
  AuthTokens,
  AvailableEntity,
} from '@/features/auth/types/auth.types';

const MINUTE = 60_000;
let sequence = 0;

export const USER = {
  id: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
  phone: '+201001234567',
  fullName: 'Ahmed Ali Hassan',
};

export function entity(
  kind: AvailableEntity['kind'],
  id: string,
  organizationId: string | null = 'org-1',
  name: string | null = null,
): AvailableEntity {
  return {
    id,
    kind,
    organizationId,
    administrativeUnitId: kind === 'REGION_ASSIGNMENT' ? 'unit-1' : null,
    name,
  };
}

/** A login/refresh answer; each call issues a distinct token pair (rotation). */
export function tokens(overrides: Partial<AuthTokens> = {}): AuthTokens {
  sequence += 1;
  return {
    tokenType: 'Bearer',
    accessToken: `access-${sequence}`,
    accessTokenExpiresAt: new Date(Date.now() + 15 * MINUTE).toISOString(),
    refreshToken: `refresh-${sequence}`,
    refreshTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * MINUTE).toISOString(),
    user: USER,
    mustChangePassword: false,
    roles: ['MAIN_ADMIN'],
    activeRole: 'MAIN_ADMIN',
    schoolId: null,
    entityKind: null,
    activeEntity: null,
    availableEntities: [],
    autoSelected: false,
    selectionRequired: false,
    ...overrides,
  };
}

export function roleResult(
  overrides: Partial<ActiveRoleResult> & { activeRole: string },
): ActiveRoleResult {
  return {
    roles: ['TEACHER', 'PARENT'],
    schoolId: null,
    entityKind: null,
    activeEntity: null,
    availableEntities: [],
    autoSelected: false,
    selectionRequired: false,
    ...overrides,
  };
}

/** Puts a session in storage, as if the user had signed in before a reload. */
export function storeSession(overrides: Partial<AuthSession> = {}): AuthSession {
  const { tokenType: _tokenType, ...session } = tokens();
  const stored = { ...session, ...overrides };
  window.localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(stored));
  return stored;
}
