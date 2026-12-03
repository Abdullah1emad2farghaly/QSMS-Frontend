import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { STALE_TIME } from '@/lib/query';

import { notificationsApi } from '../api/notifications.api';
import { notificationKeys, UNREAD_POLL_LIVE_MS, UNREAD_POLL_MS } from '../constants/query-keys';
import { PUSH_MESSAGE_TYPE } from '../services/web-push';
import { useRealtimeStore } from '../stores/realtime.store';
import type { NotificationListParams } from '../types/notifications.types';
import { useNotificationScope } from './useNotificationScope';

/**
 * The account's unread count, read again when the tab comes back into view.
 * New notifications raise it live (Socket.IO); reading or deleting on ANOTHER
 * device has no event, so it is still polled: every minute without the live
 * channel, every five minutes with it (the API calls it cheap to poll).
 */
export function useUnreadCount() {
  const { userId, enabled } = useNotificationScope();
  const live = useRealtimeStore((state) => state.connected);
  return useQuery({
    queryKey: notificationKeys.unreadCount(userId),
    queryFn: () => notificationsApi.unreadCount(),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: live ? UNREAD_POLL_LIVE_MS : UNREAD_POLL_MS,
    refetchOnWindowFocus: true,
    select: (data) => data.unreadCount,
  });
}

/** One page of the account's notifications, newest first; the page shown stays while the next loads. */
export function useNotificationList(
  params: NotificationListParams,
  options: { enabled?: boolean } = {},
) {
  const { userId, enabled } = useNotificationScope();
  return useQuery({
    queryKey: notificationKeys.list(userId, params),
    queryFn: () => notificationsApi.list(params),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

/**
 * The changes: each acts on the whole account (every device). No optimistic
 * update: once the API answers, the count and every list are read again.
 */
function useNotificationMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<void>) {
  const queryClient = useQueryClient();
  const { userId } = useNotificationScope();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) }),
  });
}

export const useMarkRead = () =>
  useNotificationMutation((id: string) => notificationsApi.markRead(id));
export const useMarkAllRead = () => useNotificationMutation(() => notificationsApi.markAllRead());
export const useDeleteNotification = () =>
  useNotificationMutation((id: string) => notificationsApi.remove(id));
export const useClearNotifications = () =>
  useNotificationMutation(() => notificationsApi.clearAll());

/**
 * Keeps the count and lists current while the app is open: when the service
 * worker receives a push, it tells the open pages, which read again at once
 * instead of waiting for the next poll.
 */
export function useNotificationsLive() {
  const queryClient = useQueryClient();
  const { userId, enabled } = useNotificationScope();

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      const data = event.data as { type?: unknown } | null;
      if (data?.type === PUSH_MESSAGE_TYPE) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [enabled, queryClient, userId]);
}
