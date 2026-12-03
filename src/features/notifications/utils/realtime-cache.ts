import type { Paginated } from '@/lib/api';

import type { AppNotification, NotificationListParams } from '../types/notifications.types';

/**
 * A notification that just arrived live, placed in a cached FIRST page of the
 * newest-first list: at the top, once (de-duplicated by `id`: the same one can
 * also come with a refetch), the API's total grown by one and the page kept to
 * its size. An unread-only page takes it only while unread. Other pages are not
 * patched (their items shift); they are read again when shown.
 */
export function withNewNotification(
  page: Paginated<AppNotification>,
  params: NotificationListParams,
  notification: AppNotification,
): Paginated<AppNotification> {
  if (params.page !== 1) return page;
  if (params.filter === 'unread' && notification.readAt !== null) return page;
  if (page.items.some((item) => item.id === notification.id)) return page;

  const total = page.meta.total + 1;
  const pageSize = page.meta.pageSize > 0 ? page.meta.pageSize : params.pageSize;
  return {
    items: [notification, ...page.items].slice(0, pageSize),
    meta: { ...page.meta, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
