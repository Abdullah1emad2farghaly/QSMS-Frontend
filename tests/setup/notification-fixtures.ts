import { vi } from 'vitest';

import type {
  AppNotification,
  PushSubscriptionInfo,
} from '@/features/notifications/types/notifications.types';

import { ok, type FakeResponse } from './fake-api';

/*
 * The account's notifications (Swagger tag "Notifications"), and a fake of the
 * browser's Web Push APIs (service worker, PushManager, Notification), which
 * jsdom does not have.
 */

export function notification(
  overrides: Partial<AppNotification> & Pick<AppNotification, 'id'>,
): AppNotification {
  return {
    type: 'EXAM_RESULT_RECORDED',
    title: 'Exam result recorded',
    body: 'Omar scored 24.5 out of 30 in the exam of 28 November.',
    data: { examId: 'exam-1' },
    readAt: null,
    createdAt: '2026-12-02T15:00:00.000Z',
    ...overrides,
  };
}

export const NOTIFICATIONS = [
  notification({ id: 'n-1' }),
  notification({
    id: 'n-2',
    type: 'GROUP_STUDENT_MOVED',
    title: 'نُقل عمر إلى مجموعة أخرى',
    body: 'نُقل عمر من حلقة الفجر إلى حلقة النور.',
    data: null,
    createdAt: '2026-12-01T09:00:00.000Z',
  }),
  notification({
    id: 'n-3',
    type: 'SOMETHING_ELSE',
    title: 'Welcome to QSMS',
    body: '',
    data: null,
    readAt: '2026-11-30T10:00:00.000Z',
    createdAt: '2026-11-30T08:00:00.000Z',
  }),
];

export const notificationPage = (items: AppNotification[], total = items.length, page = 1) =>
  ok(items, { page, pageSize: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) });

export const unreadCount = (count: number): FakeResponse => ok({ unreadCount: count });

export function pushSubscription(
  overrides: Partial<PushSubscriptionInfo> = {},
): PushSubscriptionInfo {
  return {
    id: 'push-1',
    createdAt: '2026-12-02T10:00:00.000Z',
    lastSuccessAt: null,
    isCurrentSession: true,
    ...overrides,
  };
}

export const NO_DEVICES = ok({ items: [] });
/** "hello" as a base64url VAPID key (any valid base64url will do for the fake). */
export const PUBLIC_KEY = ok({ publicKey: 'aGVsbG8' });

/** The answers of the notifications page and the bell. */
export function notificationsApi(overrides: Record<string, unknown> = {}) {
  return {
    'GET /notifications/unread-count': unreadCount(2),
    'GET /notifications': notificationPage(NOTIFICATIONS),
    'GET /notifications/push-subscriptions': NO_DEVICES,
    'GET /notifications/push/public-key': PUBLIC_KEY,
    ...overrides,
  } as Record<string, FakeResponse>;
}

// ---------------------------------------------------------------- browser Web Push fake

export const ENDPOINT = 'https://push.example.test/send/abc';

export interface FakeSubscription {
  endpoint: string;
  options: { applicationServerKey: ArrayBuffer | null };
  toJSON: () => PushSubscriptionJSON;
  unsubscribe: () => Promise<boolean>;
  unsubscribed: boolean;
}

/** A subscription made with the PUBLIC_KEY above ("hello"). */
export function fakeSubscription(): FakeSubscription {
  const subscription: FakeSubscription = {
    endpoint: ENDPOINT,
    options: { applicationServerKey: new Uint8Array([104, 101, 108, 108, 111]).buffer },
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: 'p256dh-key', auth: 'auth-secret' } }),
    unsubscribed: false,
    unsubscribe: () => {
      subscription.unsubscribed = true;
      return Promise.resolve(true);
    },
  };
  return subscription;
}

/**
 * Installs a browser that supports Web Push: a secure origin, a Notification
 * API with the given permission (and what the prompt answers), and a service
 * worker whose PushManager holds `state.subscription`. `restore()` removes it.
 */
export function installPushBrowser({
  permission = 'default',
  answer = 'granted',
  subscription = null,
}: {
  permission?: NotificationPermission;
  answer?: NotificationPermission;
  subscription?: FakeSubscription | null;
} = {}) {
  const state = { subscription, permission };
  const requestPermission = vi.fn(() => {
    state.permission = answer;
    return Promise.resolve(answer);
  });
  const subscribe = vi.fn(() => {
    state.subscription = fakeSubscription();
    return Promise.resolve(state.subscription);
  });
  const registration = {
    pushManager: { getSubscription: () => Promise.resolve(state.subscription), subscribe },
  };
  const register = vi.fn(() => Promise.resolve(registration));

  // `window` and the global scope are the same object under Vitest's jsdom; both are set to be safe.
  const scopes = [...new Set<object>([window, globalThis])];
  const define = (target: object, key: string, value: unknown) =>
    Object.defineProperty(target, key, { value, configurable: true, writable: true });
  const defineGlobal = (key: string, value: unknown) => {
    for (const scope of scopes) define(scope, key, value);
  };
  defineGlobal('isSecureContext', true);
  defineGlobal('PushManager', function PushManager() {});
  defineGlobal('Notification', {
    get permission() {
      return state.permission;
    },
    requestPermission,
  });
  define(navigator, 'serviceWorker', {
    register,
    ready: Promise.resolve(registration),
    getRegistration: () => Promise.resolve(registration),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });

  return {
    state,
    requestPermission,
    subscribe,
    register,
    restore: () => {
      for (const scope of scopes)
        for (const key of ['PushManager', 'Notification', 'isSecureContext'])
          Reflect.deleteProperty(scope, key);
      Reflect.deleteProperty(navigator, 'serviceWorker');
    },
  };
}
