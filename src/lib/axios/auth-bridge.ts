import type { HttpError } from './http-error';

/**
 * Contract between the generic HTTP client and whoever owns authentication.
 * The client knows nothing about tokens or sessions; the auth feature registers
 * an implementation at startup (dependency inversion: lib never imports features).
 */
export interface AuthBridge {
  /**
   * Token for an outgoing request. Implementations refresh it first when it is
   * about to expire. `null` sends the request without `Authorization`.
   */
  getAccessToken: () => Promise<string | null>;
  /**
   * Called once per request after a 401 whose code says the access token is
   * expired or invalid. Returns a usable token to retry with, or `null`.
   * `rejectedToken` lets concurrent requests reuse a refresh already done.
   */
  recoverFromUnauthorized: (rejectedToken: string) => Promise<string | null>;
  /** A request that carried a token still failed with an authentication error. */
  handleAuthFailure: (error: HttpError) => void;
}

let current: AuthBridge | null = null;

export function registerAuthBridge(bridge: AuthBridge): () => void {
  current = bridge;
  return () => {
    if (current === bridge) current = null;
  };
}

export function getAuthBridge(): AuthBridge | null {
  return current;
}
