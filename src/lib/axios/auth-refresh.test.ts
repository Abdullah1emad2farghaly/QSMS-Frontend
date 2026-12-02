import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthBridge, type AuthBridge } from './auth-bridge';
import { createHttpClient } from './http-client';
import { HttpError } from './http-error';

function respond(config: InternalAxiosRequestConfig, status: number, body: unknown) {
  const response = { data: body, status, statusText: '', headers: {}, config };
  if (status >= 400) {
    return Promise.reject(
      new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, config, null, response),
    );
  }
  return Promise.resolve(response);
}

const expired = {
  success: false,
  error: { code: 'ACCESS_TOKEN_EXPIRED', message: 'expired', locale: 'en' },
};

let unregister: (() => void) | null = null;
afterEach(() => unregister?.());

function bridge(overrides: Partial<AuthBridge> = {}): AuthBridge {
  const value: AuthBridge = {
    getAccessToken: vi.fn(() => Promise.resolve('old-token')),
    recoverFromUnauthorized: vi.fn(() => Promise.resolve('new-token')),
    handleAuthFailure: vi.fn(),
    ...overrides,
  };
  unregister = registerAuthBridge(value);
  return value;
}

describe('auth handling in the HTTP client', () => {
  it('attaches the bearer token and a request id', async () => {
    bridge();
    const seen: InternalAxiosRequestConfig[] = [];
    const client = createHttpClient({
      adapter: (config) => (seen.push(config), respond(config, 200, {})),
    });

    await client.get('/anything');

    expect(seen[0]?.headers.get('Authorization')).toBe('Bearer old-token');
    expect(seen[0]?.headers.get('X-Request-Id')).toEqual(expect.any(String));
  });

  it('never sends a token on public auth calls', async () => {
    const auth = bridge();
    const seen: InternalAxiosRequestConfig[] = [];
    const client = createHttpClient({
      adapter: (config) => (seen.push(config), respond(config, 200, {})),
    });

    await client.post('/auth/login', {}, { skipAuth: true });

    expect(seen[0]?.headers.has('Authorization')).toBe(false);
    expect(auth.getAccessToken).not.toHaveBeenCalled();
  });

  it('refreshes once and retries after ACCESS_TOKEN_EXPIRED', async () => {
    const auth = bridge();
    const client = createHttpClient({
      adapter: (config) =>
        config.headers.get('Authorization') === 'Bearer new-token'
          ? respond(config, 200, { ok: true })
          : respond(config, 401, expired),
    });

    const response = await client.get<{ ok: boolean }>('/protected');

    expect(response.data.ok).toBe(true);
    expect(auth.recoverFromUnauthorized).toHaveBeenCalledWith('old-token');
    expect(auth.handleAuthFailure).not.toHaveBeenCalled();
  });

  it('gives up after one retry and reports the failure', async () => {
    const auth = bridge();
    const client = createHttpClient({ adapter: (config) => respond(config, 401, expired) });

    await expect(client.get('/protected')).rejects.toBeInstanceOf(HttpError);
    expect(auth.recoverFromUnauthorized).toHaveBeenCalledTimes(1);
    expect(auth.handleAuthFailure).toHaveBeenCalledTimes(1);
  });

  it('reports a pending password change (403) without retrying', async () => {
    const auth = bridge();
    const client = createHttpClient({
      adapter: (config) =>
        respond(config, 403, {
          success: false,
          error: { code: 'PASSWORD_CHANGE_REQUIRED', message: 'change it', locale: 'en' },
        }),
    });

    await expect(client.get('/protected')).rejects.toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    expect(auth.recoverFromUnauthorized).not.toHaveBeenCalled();
    expect(auth.handleAuthFailure).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
  });
});
