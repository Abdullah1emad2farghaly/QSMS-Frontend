import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { refreshSession, useAuth } from '@/features/auth';
import type { Paginated } from '@/lib/api';
import { getAuthBridge } from '@/lib/axios';
import { env } from '@/lib/env';
import { toast } from '@/stores/toast.store';

import { notificationKeys } from '../constants/query-keys';
import { openRealtime, realtimeOrigin, setActiveRealtime } from '../services/realtime';
import { useRealtimeStore } from '../stores/realtime.store';
import type {
  AppNotification,
  NotificationListParams,
  UnreadCount,
} from '../types/notifications.types';
import { withNewNotification } from '../utils/realtime-cache';
import { useNotificationScope } from './useNotificationScope';

/**
 * The live channel for the signed-in account, while the session is ready
 * (unless `VITE_REALTIME_ENABLED=false`). One connection for the whole app: it
 * lives at the app's root, so moving between pages and areas keeps it, and it
 * closes when the session ends (or before a sign-out).
 *
 * - `notification:new`: placed at the top of the cached first pages (once, by
 *   `id`), the unread count raised by one when unread, other pages marked
 *   stale, and a toast with the API's title and text.
 * - `connection:ready`: the count and every list are read again.
 * Changes made on another device have no event: the count is still polled,
 * less often while connected, and read again when the tab comes into view.
 */
export function useRealtimeConnection() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { userId, enabled } = useNotificationScope();
  const setConnected = useRealtimeStore((state) => state.setConnected);
  // Read by the channel's callbacks: whether a session still exists when the server closes it.
  const signedIn = useRef(session !== null);
  useEffect(() => {
    signedIn.current = session !== null;
  }, [session]);

  useEffect(() => {
    if (!enabled || !env.VITE_REALTIME_ENABLED) return;
    const seen = new Set<string>();

    const close = openRealtime(
      realtimeOrigin(env.VITE_API_BASE_URL, window.location.origin),
      env.VITE_SOCKET_IO_PATH,
      {
        getToken: async () => (await getAuthBridge()?.getAccessToken()) ?? null,
        renewSession: async () => (await refreshSession()) !== null,
        isSignedIn: () => signedIn.current,
        onConnectionChange: setConnected,
        onReady: () => {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
        },
        onNotification: (notification: AppNotification) => {
          if (seen.has(notification.id)) return;
          seen.add(notification.id);

          const lists = queryClient.getQueriesData<Paginated<AppNotification>>({
            queryKey: notificationKeys.lists(userId),
          });
          for (const [key, page] of lists) {
            const params = key[3] as NotificationListParams | undefined;
            if (page && params) {
              queryClient.setQueryData(key, withNewNotification(page, params, notification));
            }
          }
          // Later pages shift by one: read again when next shown (nothing is fetched now).
          void queryClient.invalidateQueries({
            queryKey: notificationKeys.lists(userId),
            refetchType: 'none',
          });
          if (notification.readAt === null) {
            queryClient.setQueryData<UnreadCount>(notificationKeys.unreadCount(userId), (count) =>
              count ? { unreadCount: count.unreadCount + 1 } : count,
            );
          }
          toast.info(notification.title, notification.body || undefined);
        },
      },
    );
    setActiveRealtime(close);
    return () => {
      setActiveRealtime(null);
      close();
    };
  }, [enabled, queryClient, setConnected, userId]);
}
