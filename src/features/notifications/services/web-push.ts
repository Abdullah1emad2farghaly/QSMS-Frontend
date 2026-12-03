import { STORAGE_KEYS } from '@/constants/storage-keys';
import { safeStorage } from '@/utils/storage';

import type { PushSubscriptionBody } from '../types/notifications.types';

/**
 * The browser side of Web Push: the service worker (`public/sw.js`, served at
 * the site root so it controls every page), this browser's `PushSubscription`,
 * and which account turned push on here. No React, no HTTP: the hooks combine
 * these with the API.
 */

export const SERVICE_WORKER_URL = '/sw.js';
/** The message the service worker posts to open pages when a push arrives. */
export const PUSH_MESSAGE_TYPE = 'qsms:notification';

export type PushSupport = 'supported' | 'unsupported' | 'insecure';

/** Whether this browser can receive Web Push here (it needs a secure origin: https or localhost). */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const capable =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!capable) return 'unsupported';
  return window.isSecureContext ? 'supported' : 'insecure';
}

/** The browser's notification permission, or null where there is no Notification API. */
export function notificationPermission(): NotificationPermission | null {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : null;
}

/** A base64url VAPID key (`GET /notifications/push/public-key`) as the bytes `subscribe` expects. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function sameKey(current: ArrayBuffer | null | undefined, wanted: Uint8Array): boolean {
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === wanted.length && bytes.every((byte, index) => byte === wanted[index]);
}

/** The service worker registration, if this site registered one already (nothing is installed here). */
async function existingRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (pushSupport() !== 'supported') return undefined;
  return navigator.serviceWorker.getRegistration('/');
}

/** This browser's current push subscription for the site, if any. */
export async function browserSubscription(): Promise<PushSubscription | null> {
  const registration = await existingRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

/**
 * Subscribes this browser with the server's VAPID key: registers the service
 * worker (if needed), waits until it is active, and reuses a subscription made
 * with the same key (one made with another key is replaced).
 */
export async function subscribeBrowser(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/' });
  const registration = await navigator.serviceWorker.ready;
  const key = base64UrlToBytes(publicKey);
  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    if (sameKey(existing.options.applicationServerKey, key)) return existing;
    await existing.unsubscribe();
  }
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/** The body the API expects (`endpoint` + `keys`), or null for an incomplete subscription. */
export function toSubscriptionBody(subscription: PushSubscription): PushSubscriptionBody | null {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

/**
 * Which account turned Web Push on in this browser. A subscription is the
 * BROWSER's, but the server ties it to one sign-in: after signing in again,
 * the same account's subscription is renewed automatically; another account
 * signing in on this browser never receives pushes without turning them on.
 */
export const pushOwner = {
  get: (): string | null => safeStorage.get(STORAGE_KEYS.PUSH),
  set: (userId: string) => safeStorage.set(STORAGE_KEYS.PUSH, userId),
  clear: () => safeStorage.remove(STORAGE_KEYS.PUSH),
};
