import { isAxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

import { logger } from '@/lib/utils/logger';

import { getAuthBridge } from './auth-bridge';
import { toHttpError, type HttpError } from './http-error';
import './types';

/** 401 codes that mean "this access token is no longer good, a refresh may fix it". */
const REFRESHABLE_CODES = new Set(['ACCESS_TOKEN_EXPIRED', 'ACCESS_TOKEN_INVALID']);
/** 403 codes that change the state of the session itself. */
const SESSION_FORBIDDEN_CODES = new Set(['ACCOUNT_INACTIVE', 'PASSWORD_CHANGE_REQUIRED']);

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Forwards the active UI language (kept on `<html lang>` by I18nProvider). */
function attachAcceptLanguage(config: InternalAxiosRequestConfig): void {
  const language = typeof document === 'undefined' ? '' : document.documentElement.lang;
  if (language && !config.headers.has('Accept-Language')) {
    config.headers.set('Accept-Language', language);
  }
}

function readBearer(config: InternalAxiosRequestConfig): string | null {
  const header = config.headers.get('Authorization');
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
}

function isSessionError(error: HttpError): boolean {
  return (
    error.status === 401 ||
    (error.status === 403 && error.code !== null && SESSION_FORBIDDEN_CODES.has(error.code))
  );
}

/** Generic interceptors shared by every client instance. */
export function applyDefaultInterceptors(instance: AxiosInstance): void {
  instance.interceptors.request.use(async (config) => {
    attachAcceptLanguage(config);

    if (!config.headers.has('X-Request-Id')) {
      config.headers.set('X-Request-Id', createRequestId());
    }

    const bridge = getAuthBridge();
    if (bridge && !config.skipAuth && !config.headers.has('Authorization')) {
      const token = await bridge.getAccessToken();
      if (token) config.headers.set('Authorization', `Bearer ${token}`);
    }

    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      const httpError = toHttpError(error);
      const config = isAxiosError(error) ? error.config : undefined;
      const bridge = getAuthBridge();
      const sentToken = config && !config.skipAuth ? readBearer(config) : null;

      if (bridge && config && sentToken && isSessionError(httpError)) {
        const canRefresh =
          httpError.status === 401 &&
          !config.authRetried &&
          httpError.code !== null &&
          REFRESHABLE_CODES.has(httpError.code);

        if (canRefresh) {
          config.authRetried = true;
          const token = await bridge.recoverFromUnauthorized(sentToken);
          if (token) {
            config.headers.set('Authorization', `Bearer ${token}`);
            return instance.request(config);
          }
        }

        bridge.handleAuthFailure(httpError);
      }

      if (httpError.kind !== 'canceled') {
        logger.warn('HTTP request failed', {
          kind: httpError.kind,
          status: httpError.status,
          code: httpError.code,
          requestId: httpError.requestId,
        });
      }

      return Promise.reject(httpError);
    },
  );
}
