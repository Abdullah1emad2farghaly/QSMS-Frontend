import 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Never attach an access token and never try to refresh one.
     * Set on public authentication endpoints (login, refresh, password recovery),
     * where a stale token must not interfere.
     */
    skipAuth?: boolean;
    /** Internal: set once a request has been retried after a token refresh. */
    authRetried?: boolean;
  }
}

export {};
