/**
 * Types mirroring the Swagger "Notifications" contracts. Field names and
 * nullability follow Swagger. (`AppNotification`, not `Notification`, to stay
 * clear of the browser's own `Notification`.)
 */

/** `Notification`: one notification of the ACCOUNT (the same on every device). */
export interface AppNotification {
  id: string;
  /** Stable, language-independent kind, e.g. `EXAM_RESULT_RECORDED`. Not an enum in Swagger. */
  type: string;
  /** Rendered once, when created, in the account's language (else Arabic). Never changes. */
  title: string;
  /** The rendered text, in the same language as the title. */
  body: string;
  /**
   * Language-neutral ids/parameters attached by the producing module, or null.
   * Its keys are not documented per type, so nothing here relies on them.
   */
  data: Record<string, unknown> | null;
  /** When first read (on any device), or null while unread. */
  readAt: string | null;
  createdAt: string;
}

/** `GET /notifications/unread-count` */
export interface UnreadCount {
  unreadCount: number;
}

/** Which notifications a list shows (`filter[unread]`). */
export type NotificationFilter = 'all' | 'unread';
export const NOTIFICATION_FILTERS: readonly NotificationFilter[] = ['all', 'unread'];

export interface NotificationListParams {
  page: number;
  pageSize: number;
  filter: NotificationFilter;
}

/** `PushSubscription`: one browser subscribed to Web Push (ids and times only). */
export interface PushSubscriptionInfo {
  id: string;
  createdAt: string;
  /** When a push last reached this browser, or null. */
  lastSuccessAt: string | null;
  /** True when created by the session that made the request (this sign-in). */
  isCurrentSession: boolean;
}

/** `POST /notifications/push-subscriptions` body: the browser's `PushSubscription`. */
export interface PushSubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
