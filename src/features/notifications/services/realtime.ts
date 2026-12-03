import { io } from 'socket.io-client';

import type { AppNotification } from '../types/notifications.types';

/**
 * The live channel of the notifications (backend Module 31, Socket.IO 4): on
 * the API's ORIGIN (not under `/api/v1`), path `/socket.io` by default,
 * authenticated with the access token in the handshake's `auth.token` (never
 * in the URL). The server puts the connection in its account's room; the
 * client sends nothing and only listens:
 * - `notification:new`: a notification already saved, shaped like an item of
 *   `GET /notifications`;
 * - `connection:ready`: after every (re)connection: read the list and count
 *   again, to catch up on anything missed meanwhile.
 * The REST API stays the source of truth; this only brings new ones at once.
 */

export interface RealtimeHandlers {
  /** The token for each (re)connection, refreshed first when about to expire. */
  getToken: () => Promise<string | null>;
  /** Renews the session after the server refused or closed it; true when still signed in. */
  renewSession: () => Promise<boolean>;
  isSignedIn: () => boolean;
  onNotification: (notification: AppNotification) => void;
  onReady: () => void;
  onConnectionChange: (connected: boolean) => void;
}

/** The connection errors the server documents (`err.data.code`, also in `err.message`). */
type ConnectError = Error & { data?: { code?: unknown } };

/** A server-closed connection is renewed at most this often (guards against a closing loop). */
const RENEW_INTERVAL_MS = 30_000;

/** The API's origin, from `VITE_API_BASE_URL` (absolute, or relative to the page). */
export function realtimeOrigin(apiBaseUrl: string, pageOrigin: string): string {
  return new URL(apiBaseUrl, pageOrigin).origin;
}

/** A payload shaped like `Notification` (the parts this client relies on). */
export function isNotification(value: unknown): value is AppNotification {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    typeof item.createdAt === 'string' &&
    (item.readAt === null || typeof item.readAt === 'string')
  );
}

/**
 * Opens the live channel and returns the function that closes it. Network
 * drops are retried by Socket.IO itself. An expired or revoked token
 * (`AUTHENTICATION_FAILED`), or a connection the server closed (logout
 * elsewhere, session ended: Socket.IO does not reconnect by itself then), is
 * retried once after renewing the session; if the session is over, the channel
 * stays closed. `AUTHENTICATION_REQUIRED` and `PASSWORD_CHANGE_REQUIRED` are
 * never retried.
 */
export function openRealtime(origin: string, path: string, handlers: RealtimeHandlers): () => void {
  let closed = false;
  let authRetried = false;
  let lastRenewal = 0;

  const socket = io(origin, {
    path,
    transports: ['websocket', 'polling'],
    // A function, so every (re)connection carries the latest token.
    auth: (send) => {
      handlers.getToken().then(
        (token) => send({ token: token ?? '' }),
        () => send({ token: '' }),
      );
    },
  });

  const reconnectAfterRenewal = async () => {
    if (closed) return;
    const renewed = await handlers.renewSession().catch(() => false);
    if (renewed && !closed) socket.connect();
  };

  socket.on('connect', () => {
    authRetried = false;
    handlers.onConnectionChange(true);
  });

  socket.on('connection:ready', () => handlers.onReady());

  socket.on('notification:new', (payload: unknown) => {
    if (isNotification(payload)) handlers.onNotification(payload);
  });

  socket.on('connect_error', (error: Error) => {
    handlers.onConnectionChange(false);
    const { data } = error as ConnectError;
    const code = typeof data?.code === 'string' ? data.code : error.message;
    if (code === 'AUTHENTICATION_FAILED' && !authRetried) {
      authRetried = true;
      void reconnectAfterRenewal();
    }
  });

  socket.on('disconnect', (reason: string) => {
    handlers.onConnectionChange(false);
    const now = Date.now();
    if (
      reason === 'io server disconnect' &&
      handlers.isSignedIn() &&
      now - lastRenewal > RENEW_INTERVAL_MS
    ) {
      lastRenewal = now;
      void reconnectAfterRenewal();
    }
  });

  return () => {
    closed = true;
    socket.removeAllListeners();
    socket.disconnect();
    handlers.onConnectionChange(false);
  };
}

/** The open channel, if any: closed on purpose before signing out (see `sign-out.ts`). */
let active: (() => void) | null = null;

export function setActiveRealtime(close: (() => void) | null): void {
  active = close;
}

export function closeActiveRealtime(): void {
  const close = active;
  active = null;
  close?.();
}
