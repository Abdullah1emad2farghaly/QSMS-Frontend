import type { NotificationListParams } from '../types/notifications.types';

/**
 * Keys of the notifications. They belong to the ACCOUNT, so every key starts
 * with the signed-in user's id (signing out and switching role also clear the
 * whole cache). `all(userId)` is invalidated after any change.
 */
export const notificationKeys = {
  all: (userId: string) => ['notifications', userId] as const,
  unreadCount: (userId: string) => ['notifications', userId, 'unread-count'] as const,
  lists: (userId: string) => ['notifications', userId, 'list'] as const,
  list: (userId: string, params: NotificationListParams) =>
    ['notifications', userId, 'list', params] as const,
  pushSubscriptions: (userId: string) => ['notifications', userId, 'push-subscriptions'] as const,
  /** The server's VAPID key: the same for everyone. */
  pushPublicKey: () => ['notifications', 'push-public-key'] as const,
};

/** The unread count is polled this often without the live channel (the API calls it cheap to poll). */
export const UNREAD_POLL_MS = 60_000;
/** With the live channel, only changes made on other devices need the poll. */
export const UNREAD_POLL_LIVE_MS = 5 * 60_000;
/** Page size of the notifications page; the header shows the latest few. */
export const NOTIFICATIONS_PAGE_SIZE = 20;
export const LATEST_COUNT = 6;
