import { hasErrorCode, isHttpError, registerAuthBridge, type HttpError } from '@/lib/axios';
import { queryClient } from '@/lib/query';
import { logger } from '@/lib/utils/logger';

import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/auth.store';
import type {
  ActiveRoleResult,
  AuthSession,
  AuthTokens,
  SessionContext,
  SignOutReason,
} from '../types/auth.types';

import { tokenStorage } from './token-storage';

/*
 * Session lifecycle — the single owner of tokens.
 *
 * - Access token: short-lived JWT, sent as `Authorization: Bearer` by the HTTP client.
 * - Refresh token: single-use; `POST /auth/refresh` returns a new pair every time.
 * - Restore after reload: the API has no "current user" endpoint, so the stored
 *   refresh token is exchanged once at startup; the answer also refreshes roles
 *   and the role/entity context.
 * - Concurrency: one refresh at a time per tab (shared promise) and across tabs
 *   (Web Locks). Inside the lock the stored session is re-read: if another tab
 *   already rotated the token, its result is adopted instead of reusing an old
 *   refresh token (which the API treats as theft).
 */

/** Refresh this long before the access token expires, to absorb clock skew and latency. */
const EXPIRY_MARGIN_MS = 30_000;
const REFRESH_LOCK = 'qsms.auth.refresh';
const MAX_CONFLICT_RETRIES = 1;

let refreshInFlight: Promise<AuthSession | null> | null = null;
let bootstrapInFlight: Promise<void> | null = null;

const getState = () => useAuthStore.getState();

function toSession(tokens: AuthTokens): AuthSession {
  const { tokenType: _tokenType, ...session } = tokens;
  return session;
}

function pickContext(context: SessionContext): SessionContext {
  return {
    roles: context.roles,
    activeRole: context.activeRole,
    schoolId: context.schoolId,
    entityKind: context.entityKind,
    activeEntity: context.activeEntity,
    availableEntities: context.availableEntities,
    autoSelected: context.autoSelected,
    selectionRequired: context.selectionRequired,
  };
}

function commit(session: AuthSession): void {
  tokenStorage.write(session);
  useAuthStore.setState({ status: 'authenticated', session, signOutReason: null });
}

function expiresWithin(isoDate: string, marginMs: number): boolean {
  const time = Date.parse(isoDate);
  return Number.isNaN(time) || time - Date.now() <= marginMs;
}

export function isAccessTokenFresh(session: AuthSession): boolean {
  return !expiresWithin(session.accessTokenExpiresAt, EXPIRY_MARGIN_MS);
}

export function isRefreshTokenUsable(session: AuthSession): boolean {
  return !expiresWithin(session.refreshTokenExpiresAt, 0);
}

/** Ends the session locally: storage, state and every cached query. */
export function clearSession(reason: SignOutReason | null): void {
  tokenStorage.clear();
  queryClient.clear();
  useAuthStore.setState({ status: 'unauthenticated', session: null, signOutReason: reason });
}

/** Starts a session from a login answer. */
export function establishSession(tokens: AuthTokens): void {
  queryClient.clear();
  commit(toSession(tokens));
}

/** Applies a new role/entity context (`switch-role` / `switch-entity` answers). */
export function applySessionContext(result: ActiveRoleResult): void {
  const { session } = getState();
  if (!session) return;
  // Data cached under the previous role or entity must not leak into the new one.
  queryClient.clear();
  commit({ ...session, ...pickContext(result) });
}

/** After `POST /auth/change-password`: the session stays, the requirement is gone. */
export function markPasswordChanged(): void {
  const { session } = getState();
  if (session?.mustChangePassword) commit({ ...session, mustChangePassword: false });
}

function markPasswordChangeRequired(): void {
  const { session } = getState();
  if (session && !session.mustChangePassword) commit({ ...session, mustChangePassword: true });
}

/** Runs the refresh under a cross-tab lock where the browser supports Web Locks. */
async function withRefreshLock(
  task: () => Promise<AuthSession | null>,
): Promise<AuthSession | null> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    // lib.dom types the result as Promise<Promise<T>>; awaiting unwraps it (the runtime value is T).
    return await navigator.locks.request(REFRESH_LOCK, task);
  }
  return task();
}

/** True for answers that end the session for good (as opposed to network/5xx failures). */
function isTerminalRefreshError(error: unknown): error is HttpError {
  return isHttpError(error) && (error.status === 401 || error.code === 'ACCOUNT_INACTIVE');
}

function rotate(knownRefreshToken: string): Promise<AuthSession | null> {
  return withRefreshLock(async () => {
    const stored = tokenStorage.read();

    if (!stored) {
      // Another tab signed out while we waited.
      clearSession('other-device');
      return null;
    }

    if (stored.refreshToken !== knownRefreshToken) {
      // Another tab already rotated the pair: adopt it.
      useAuthStore.setState({ status: 'authenticated', session: stored, signOutReason: null });
      return stored;
    }

    for (let attempt = 0; ; attempt += 1) {
      try {
        const session = toSession(await authApi.refresh(stored.refreshToken));
        commit(session);
        return session;
      } catch (error) {
        if (
          hasErrorCode(error, 'SESSION_CONCURRENT_MODIFICATION') &&
          attempt < MAX_CONFLICT_RETRIES
        ) {
          continue;
        }
        if (isTerminalRefreshError(error)) {
          logger.info('Session ended during refresh', error.code);
          clearSession(error.code === 'ACCOUNT_INACTIVE' ? 'account-inactive' : 'session-expired');
          return null;
        }
        // Offline or server error: keep the session, the next request will try again.
        throw error;
      }
    }
  });
}

/**
 * Rotates the token pair. Concurrent callers share one request.
 * Resolves `null` when the session ended; rejects on network/server failures.
 */
export function refreshSession(): Promise<AuthSession | null> {
  const { session } = getState();
  if (!session) return Promise.resolve(null);

  refreshInFlight ??= rotate(session.refreshToken).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/**
 * Restores the session at startup. Safe to call repeatedly (React StrictMode).
 * Without a usable stored session the user is simply signed out.
 */
export function bootstrapSession(): Promise<void> {
  bootstrapInFlight ??= (async () => {
    const stored = tokenStorage.read();

    if (!stored || !isRefreshTokenUsable(stored)) {
      tokenStorage.clear();
      useAuthStore.setState({ status: 'unauthenticated', session: null, signOutReason: null });
      return;
    }

    useAuthStore.setState({ session: stored });
    try {
      await refreshSession();
    } catch (error) {
      // Backend unreachable: continue with the stored context; requests refresh later.
      logger.warn('Could not refresh the session at startup', error);
      useAuthStore.setState({ status: 'authenticated', session: stored, signOutReason: null });
    }
  })();
  return bootstrapInFlight;
}

/** Ends the current session on the server (best effort), then locally. */
/**
 * Work other features must do while the session is still valid, just before
 * it ends on purpose (sign out, sign out everywhere): e.g. the notifications
 * feature removes this browser's Web Push subscription. Registered once at
 * startup by the app; each task is best effort and bounded in time, so a slow
 * or failing task never keeps anyone signed in.
 */
type SignOutTask = () => Promise<void>;
const signOutTasks = new Set<SignOutTask>();
const SIGN_OUT_TASK_TIMEOUT_MS = 3_000;

/** Runs `task` before every deliberate sign-out; returns the unregister function. */
export function onBeforeSignOut(task: SignOutTask): () => void {
  signOutTasks.add(task);
  return () => {
    signOutTasks.delete(task);
  };
}

async function runSignOutTasks(): Promise<void> {
  if (signOutTasks.size === 0) return;
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, SIGN_OUT_TASK_TIMEOUT_MS));
  const tasks = Promise.allSettled([...signOutTasks].map((task) => task())).then((results) => {
    for (const result of results) {
      if (result.status === 'rejected') logger.warn('A sign-out task failed', result.reason);
    }
  });
  await Promise.race([tasks, timeout]);
}

export async function signOut(): Promise<void> {
  await runSignOutTasks();
  try {
    await authApi.logout();
  } catch (error) {
    // The local session ends regardless; an already-revoked session is fine.
    logger.warn('Logout request failed', error);
  } finally {
    clearSession('logout');
  }
}

/** Ends every session of the account, including this one. */
export async function signOutEverywhere(): Promise<void> {
  await runSignOutTasks();
  await authApi.logoutAll();
  clearSession('logout');
}

let stopSync: (() => void) | null = null;

/**
 * Wires authentication into the app (idempotent):
 * - registers the token provider with the HTTP client;
 * - mirrors sign-in, sign-out and token rotation from other tabs.
 */
export function initAuth(): () => void {
  if (stopSync) return stopSync;

  const unregister = registerAuthBridge({
    async getAccessToken() {
      const { session } = getState();
      if (!session) return null;
      if (isAccessTokenFresh(session)) return session.accessToken;
      if (!isRefreshTokenUsable(session)) {
        clearSession('session-expired');
        return null;
      }
      try {
        return (await refreshSession())?.accessToken ?? null;
      } catch {
        // Offline: send the current token; the request fails on its own terms.
        return session.accessToken;
      }
    },

    async recoverFromUnauthorized(rejectedToken) {
      const { session } = getState();
      if (!session) return null;
      // A concurrent request already refreshed: retry with the new token.
      if (session.accessToken !== rejectedToken) return session.accessToken;
      try {
        return (await refreshSession())?.accessToken ?? null;
      } catch {
        return null;
      }
    },

    handleAuthFailure(error) {
      if (error.code === 'PASSWORD_CHANGE_REQUIRED') {
        markPasswordChangeRequired();
      } else if (error.code === 'ACCOUNT_INACTIVE') {
        clearSession('account-inactive');
      } else if (error.status === 401 && getState().session) {
        clearSession('session-expired');
      }
    },
  });

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== tokenStorage.key) return;
    const stored = tokenStorage.read();
    const { session, status } = getState();

    if (!stored) {
      if (status === 'authenticated') clearSession('other-device');
      return;
    }
    if (stored.accessToken !== session?.accessToken) {
      if (stored.user.id !== session?.user.id) queryClient.clear();
      useAuthStore.setState({ status: 'authenticated', session: stored, signOutReason: null });
    }
  };
  window.addEventListener('storage', onStorage);

  stopSync = () => {
    unregister();
    window.removeEventListener('storage', onStorage);
    stopSync = null;
  };
  return stopSync;
}

/** Test helper: resets module state between tests. */
export function resetSessionManagerForTests(): void {
  refreshInFlight = null;
  bootstrapInFlight = null;
  stopSync?.();
}
