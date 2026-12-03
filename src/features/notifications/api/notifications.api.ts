import { api } from '@/lib/api';

import type {
  AppNotification,
  NotificationListParams,
  PushSubscriptionBody,
  PushSubscriptionInfo,
  UnreadCount,
} from '../types/notifications.types';

const segment = (id: string) => encodeURIComponent(id);

/**
 * Notifications (Swagger tag "Notifications"): authentication only, every role.
 * Everything is the ACCOUNT's, derived from the access token: no account id is
 * ever sent, and read/delete/clear act on every device of the account.
 */
export const notificationsApi = {
  /** `GET /notifications`: one page, newest first; `filter[unread]=true` for unread only. */
  list: ({ page, pageSize, filter }: NotificationListParams) =>
    api.getPage<AppNotification>('/notifications', {
      params: {
        page: String(page),
        pageSize: String(pageSize),
        sort: '-createdAt',
        ...(filter === 'unread' ? { 'filter[unread]': 'true' } : {}),
      },
    }),

  /** `GET /notifications/unread-count`: cheap to poll. */
  unreadCount: () => api.get<UnreadCount>('/notifications/unread-count'),

  /** `POST /notifications/{id}/read` (204, idempotent; keeps the first read time). */
  markRead: (id: string) => api.postNoContent(`/notifications/${segment(id)}/read`),

  /** `POST /notifications/read-all` (204). */
  markAllRead: () => api.postNoContent('/notifications/read-all'),

  /** `DELETE /notifications/{id}` (204, permanent, idempotent). */
  remove: (id: string) => api.deleteNoContent(`/notifications/${segment(id)}`),

  /** `DELETE /notifications` (204): every notification of the account, permanently. */
  clearAll: () => api.deleteNoContent('/notifications'),

  /** `GET /notifications/push/public-key`: the VAPID key (`422 PUSH_NOT_CONFIGURED` when off). */
  pushPublicKey: () => api.get<{ publicKey: string }>('/notifications/push/public-key'),

  /** `GET /notifications/push-subscriptions`: the account's subscribed browsers. */
  pushSubscriptions: () =>
    api.get<{ items: PushSubscriptionInfo[] }>('/notifications/push-subscriptions'),

  /** `POST /notifications/push-subscriptions`: registers (or refreshes) this browser for this session. */
  subscribePush: (body: PushSubscriptionBody) =>
    api.post<PushSubscriptionInfo, PushSubscriptionBody>('/notifications/push-subscriptions', body),

  /** `POST /notifications/push-subscriptions/unsubscribe` (204, idempotent). */
  unsubscribePush: (endpoint: string) =>
    api.postNoContent<{ endpoint: string }>('/notifications/push-subscriptions/unsubscribe', {
      endpoint,
    }),
};
