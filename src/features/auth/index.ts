/**
 * Public API of the "auth" feature.
 * Routes are exposed separately through `./routes` (router only).
 */
export { AccountChip } from './components/AccountChip';
export { ContextSwitcher } from './components/ContextSwitcher';
export { EditAccountDialog, type AccountChanges } from './components/EditAccountDialog';
export { RequireRole } from './components/RequireRole';
export { AuthBootstrap, RequireAuth } from './components/RouteGuards';
export { AUTH_ROUTES } from './constants/routes';
export { useAuth, type UseAuthResult } from './hooks/useAuth';
export { useEntityLabels, type EntityLabel } from './hooks/useEntityLabels';
export {
  accountNameSchema,
  nameParts,
  newPasswordSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  phoneSchema,
  toAsciiDigits,
} from './schemas/credentials.schema';
export { initAuth, onBeforeSignOut, refreshSession, signOut } from './services/session-manager';
export type {
  AuthSession,
  AvailableEntity,
  EntityKind,
  RoleCode,
  SignOutReason,
} from './types/auth.types';
export { getAuthStep, pathForStep, type AuthStep } from './utils/auth-flow';
export { roleName } from './utils/role-labels';
