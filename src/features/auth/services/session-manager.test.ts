import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { getAuthBridge, HttpError } from '@/lib/axios';

import { roleResult, storeSession, tokens } from '../../../../tests/setup/auth-fixtures';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/auth.store';

import {
  applySessionContext,
  bootstrapSession,
  initAuth,
  onBeforeSignOut,
  refreshSession,
  signOut,
} from './session-manager';

// A spy, not vi.mock: the test setup imports the session manager before this
// file runs, so a module mock would come too late. The spy replaces the call
// on the shared `authApi` object, which the session manager reads at call time.
let refresh: MockInstance<typeof authApi.refresh>;
const unauthorized = (code: string) =>
  new HttpError({ message: code, kind: 'http', status: 401, code });
const stored = () =>
  JSON.parse(window.localStorage.getItem(STORAGE_KEYS.AUTH_SESSION) ?? 'null') as {
    refreshToken: string;
  } | null;

beforeEach(() => {
  refresh = vi.spyOn(authApi, 'refresh');
});

describe('bootstrapSession (restore after reload)', () => {
  it('signs out when nothing is stored, without calling the API', async () => {
    await bootstrapSession();
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', session: null });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('exchanges the stored refresh token and stores the rotated pair', async () => {
    const before = storeSession();
    const next = tokens({ roles: ['TEACHER'], activeRole: 'TEACHER' });
    refresh.mockResolvedValue(next);

    await bootstrapSession();

    expect(refresh).toHaveBeenCalledWith(before.refreshToken);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().session?.activeRole).toBe('TEACHER');
    expect(stored()?.refreshToken).toBe(next.refreshToken);
  });

  it('drops a session whose refresh token has expired', async () => {
    storeSession({ refreshTokenExpiresAt: new Date(Date.now() - 1000).toISOString() });
    await bootstrapSession();
    expect(refresh).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(stored()).toBeNull();
  });

  it('ends the session when the API rejects the refresh token', async () => {
    storeSession();
    refresh.mockRejectedValue(unauthorized('REFRESH_TOKEN_REUSED'));
    await bootstrapSession();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      signOutReason: 'session-expired',
    });
    expect(stored()).toBeNull();
  });

  it('keeps the stored session when the backend is unreachable', async () => {
    const before = storeSession();
    refresh.mockRejectedValue(new HttpError({ message: 'offline', kind: 'network' }));
    await bootstrapSession();
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().session?.refreshToken).toBe(before.refreshToken);
  });
});

describe('refreshSession', () => {
  it('shares one request between concurrent callers', async () => {
    const before = storeSession();
    useAuthStore.setState({ status: 'authenticated', session: before });
    refresh.mockResolvedValue(tokens());

    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(new Set(results.map((session) => session?.accessToken)).size).toBe(1);
  });

  it('adopts a pair another tab already rotated instead of reusing the old token', async () => {
    const mine = storeSession();
    useAuthStore.setState({ status: 'authenticated', session: mine });
    const otherTab = storeSession(); // overwrites storage with a newer pair

    const result = await refreshSession();

    expect(refresh).not.toHaveBeenCalled();
    expect(result?.refreshToken).toBe(otherTab.refreshToken);
  });

  it('retries once on a concurrent session update (409)', async () => {
    storeSession();
    useAuthStore.setState({ status: 'authenticated', session: storeSession() });
    refresh
      .mockRejectedValueOnce(
        new HttpError({
          message: 'conflict',
          kind: 'http',
          status: 409,
          code: 'SESSION_CONCURRENT_MODIFICATION',
        }),
      )
      .mockResolvedValueOnce(tokens());

    await expect(refreshSession()).resolves.not.toBeNull();
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe('auth bridge (HTTP client integration)', () => {
  it('returns the current token while it is fresh, and refreshes it when about to expire', async () => {
    initAuth();
    const fresh = storeSession();
    useAuthStore.setState({ status: 'authenticated', session: fresh });
    const bridge = getAuthBridge();
    expect(await bridge?.getAccessToken()).toBe(fresh.accessToken);

    const expiring = storeSession({
      accessTokenExpiresAt: new Date(Date.now() + 5_000).toISOString(),
    });
    useAuthStore.setState({ session: expiring });
    const next = tokens();
    refresh.mockResolvedValue(next);
    expect(await bridge?.getAccessToken()).toBe(next.accessToken);
  });

  it('marks the session when the backend requires a password change', () => {
    initAuth();
    useAuthStore.setState({ status: 'authenticated', session: storeSession() });
    getAuthBridge()?.handleAuthFailure(
      new HttpError({ message: 'x', kind: 'http', status: 403, code: 'PASSWORD_CHANGE_REQUIRED' }),
    );
    expect(useAuthStore.getState().session?.mustChangePassword).toBe(true);
  });

  it('signs out when a request still fails with 401', () => {
    initAuth();
    useAuthStore.setState({ status: 'authenticated', session: storeSession() });
    getAuthBridge()?.handleAuthFailure(unauthorized('SESSION_REVOKED'));
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      signOutReason: 'session-expired',
    });
  });
});

describe('stored sessions from before API 0.72.1', () => {
  it('read missing name fields as null instead of discarding the session', async () => {
    const legacy = storeSession();
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.AUTH_SESSION) ?? '{}') as {
      user: Record<string, unknown>;
    };
    delete raw.user.fullName;
    window.localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(raw));
    refresh.mockRejectedValue(new HttpError({ message: 'offline', kind: 'network' }));

    await bootstrapSession();

    expect(useAuthStore.getState().session).toMatchObject({
      refreshToken: legacy.refreshToken,
      user: { fullName: null },
    });
  });
});

describe('applySessionContext', () => {
  it('replaces the role/entity context and keeps the tokens', () => {
    const session = storeSession({ roles: ['TEACHER', 'PARENT'], activeRole: null });
    useAuthStore.setState({ status: 'authenticated', session });

    applySessionContext(roleResult({ activeRole: 'PARENT', entityKind: null }));

    const next = useAuthStore.getState().session;
    expect(next?.activeRole).toBe('PARENT');
    expect(next?.accessToken).toBe(session.accessToken);
  });
});

describe('onBeforeSignOut', () => {
  it('runs the registered tasks while the session is still valid, then signs out', async () => {
    const session = storeSession();
    useAuthStore.setState({ status: 'authenticated', session });
    const order: string[] = [];
    const logout = vi.spyOn(authApi, 'logout').mockImplementation(() => {
      order.push('logout');
      return Promise.resolve(undefined);
    });
    const unregister = onBeforeSignOut(() => {
      // The session (and its token) still exists when the task runs.
      order.push(useAuthStore.getState().session ? 'task with session' : 'task without session');
      return Promise.resolve();
    });

    await signOut();
    unregister();

    expect(order).toEqual(['task with session', 'logout']);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('signs out even when a task fails', async () => {
    const session = storeSession();
    useAuthStore.setState({ status: 'authenticated', session });
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined);
    const unregister = onBeforeSignOut(() => Promise.reject(new Error('push service down')));

    await signOut();
    unregister();

    expect(useAuthStore.getState().session).toBeNull();
  });
});
