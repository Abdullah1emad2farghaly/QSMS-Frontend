/**
 * Types mirroring the Swagger contracts of the Authentication and
 * Password recovery tags (`/auth/*`). Field names and nullability follow Swagger.
 */

/** Role codes listed by `AuthTokens.roles`. Other endpoints type roles as plain strings. */
export const KNOWN_ROLES = [
  'MAIN_ADMIN',
  'ORGANIZATION_MANAGER',
  'REGION_MANAGER',
  'SCHOOL_MANAGER',
  'TEACHER',
  'STUDENT',
  'PARENT',
  'SUBSCRIPTION_COLLECTOR',
] as const;

export type KnownRole = (typeof KNOWN_ROLES)[number];
/** A role code. Kept as `string`: `ActiveRoleResult.roles` is not an enum in Swagger. */
export type RoleCode = string;

export const ENTITY_KINDS = ['ORGANIZATION', 'SCHOOL', 'REGION_ASSIGNMENT'] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

/** `AvailableEntity`: an entity the session may act in under its active role. */
export interface AvailableEntity {
  /** Organization id, school id or Region Manager assignment id, depending on `kind`. */
  id: string;
  kind: EntityKind;
  organizationId: string | null;
  /** Region assignments only: the managed administrative unit. */
  administrativeUnitId: string | null;
  /**
   * Display name (API 0.72.1): the organization name, the school name, or the
   * managed unit's name. `null` only when the API cannot resolve it.
   */
  name: string | null;
}

/** The role/entity context of a session, shared by `AuthTokens` and `ActiveRoleResult`. */
export interface SessionContext {
  roles: RoleCode[];
  activeRole: RoleCode | null;
  /** Legacy mirror of a SCHOOL `activeEntity`; prefer `activeEntity`. */
  schoolId: string | null;
  /** Kind of entity the active role acts in; `null` for roles without an entity concept. */
  entityKind: EntityKind | null;
  activeEntity: AvailableEntity | null;
  availableEntities: AvailableEntity[];
  autoSelected: boolean;
  selectionRequired: boolean;
}

export interface AuthUser {
  id: string;
  /** Normalized phone number (the login identifier). */
  phone: string;
  /** Canonical three-part name (API 0.72.1); `null` when the account has none yet. */
  fullName: string | null;
}

/** `AuthTokens`: answer of `POST /auth/login` and `POST /auth/refresh`. */
export interface AuthTokens extends SessionContext {
  tokenType: 'Bearer';
  accessToken: string;
  accessTokenExpiresAt: string;
  /** Opaque and single-use: every refresh rotates it. */
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthUser;
  mustChangePassword: boolean;
}

/** `ActiveRoleResult`: answer of `POST /auth/switch-role` and `POST /auth/switch-entity`. */
export interface ActiveRoleResult extends SessionContext {
  activeRole: RoleCode;
}

/** What the client keeps for a signed-in session. */
export type AuthSession = Omit<AuthTokens, 'tokenType'>;

export interface LoginRequest {
  phone: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** `DeviceSession` from `GET /auth/sessions`. */
export interface DeviceSession {
  /** Session id (not a token). */
  id: string;
  deviceLabel: string | null;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface DeviceSessionList {
  maxActiveSessions: number;
  items: DeviceSession[];
}

export interface PasswordRecoveryRequestResult {
  expiresInSeconds: number;
}

export interface PasswordRecoveryVerifyResult {
  resetToken: string;
  resetTokenExpiresAt: string;
}

/** Why the client ended a session; drives the message on the sign-in screen. */
export type SignOutReason =
  'logout' | 'session-expired' | 'account-inactive' | 'password-reset' | 'other-device';
