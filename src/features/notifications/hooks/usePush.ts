import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';
import { logger } from '@/lib/utils/logger';

import { notificationsApi } from '../api/notifications.api';
import { notificationKeys } from '../constants/query-keys';
import {
  browserSubscription,
  notificationPermission,
  pushOwner,
  pushSupport,
  subscribeBrowser,
  toSubscriptionBody,
} from '../services/web-push';
import { useNotificationScope } from './useNotificationScope';

/** Where Web Push stands for this browser and this sign-in. */
export type PushStatus =
  | 'checking'
  /** No service worker / Push API in this browser. */
  | 'unsupported'
  /** Not a secure origin (https or localhost). */
  | 'insecure'
  /** The server has no VAPID keys (`422 PUSH_NOT_CONFIGURED`); in-app notifications still work. */
  | 'not-configured'
  /** The person blocked notifications for this site in the browser. */
  | 'blocked'
  /** This browser receives this account's notifications for this sign-in. */
  | 'on'
  | 'off';

/** The browser said no (or the prompt was dismissed). */
export class PushPermissionError extends Error {
  readonly permission: NotificationPermission;

  constructor(permission: NotificationPermission) {
    super(`Notification permission: ${permission}`);
    this.name = 'PushPermissionError';
    this.permission = permission;
  }
}

const browserKey = (userId: string) => ['notifications', userId, 'browser-subscription'] as const;

/**
 * Web Push for this browser: whether it can be on, whether it is (a browser
 * subscription AND, on the server, a subscription of this very sign-in), and
 * the two actions. Turning it on asks the browser's permission, subscribes with
 * the server's VAPID key and registers the subscription; turning it off removes
 * it from the server and from the browser.
 */
export function usePush() {
  const queryClient = useQueryClient();
  const { userId, enabled } = useNotificationScope();
  const support = pushSupport();
  const usable = enabled && support === 'supported';

  const publicKey = useQuery({
    queryKey: notificationKeys.pushPublicKey(),
    queryFn: () => notificationsApi.pushPublicKey(),
    enabled: usable,
    staleTime: STALE_TIME.static,
    retry: false,
  });
  const servers = useQuery({
    queryKey: notificationKeys.pushSubscriptions(userId),
    queryFn: () => notificationsApi.pushSubscriptions(),
    enabled,
    staleTime: STALE_TIME.short,
    select: (data) => data.items,
  });
  const browser = useQuery({
    queryKey: browserKey(userId),
    queryFn: () => browserSubscription(),
    enabled: usable,
    staleTime: STALE_TIME.none,
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: browserKey(userId) }),
      queryClient.invalidateQueries({ queryKey: notificationKeys.pushSubscriptions(userId) }),
    ]);

  const enable = useMutation({
    mutationFn: async () => {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new PushPermissionError(permission);
      const { publicKey: key } = await queryClient.fetchQuery({
        queryKey: notificationKeys.pushPublicKey(),
        queryFn: () => notificationsApi.pushPublicKey(),
        staleTime: STALE_TIME.static,
      });
      const subscription = await subscribeBrowser(key);
      const body = toSubscriptionBody(subscription);
      if (!body) throw new Error('The browser returned an incomplete push subscription.');
      await notificationsApi.subscribePush(body);
      pushOwner.set(userId);
    },
    onSettled: refresh,
  });

  const disable = useMutation({
    mutationFn: async () => {
      const subscription = await browserSubscription();
      if (subscription) {
        await notificationsApi.unsubscribePush(subscription.endpoint);
        await subscription.unsubscribe();
      }
      pushOwner.clear();
    },
    onSettled: refresh,
  });

  let status: PushStatus;
  if (support !== 'supported') status = support;
  else if (hasErrorCode(publicKey.error, 'PUSH_NOT_CONFIGURED')) status = 'not-configured';
  else if (notificationPermission() === 'denied') status = 'blocked';
  else if (browser.isPending || servers.isPending) status = 'checking';
  else status = browser.data && servers.data?.some((item) => item.isCurrentSession) ? 'on' : 'off';

  return { status, subscriptions: servers, enable, disable };
}

let renewedFor: string | null = null;

/**
 * After signing in again, the SAME account's earlier opt-in on this browser is
 * renewed for the new sign-in (the server drops a subscription when its session
 * ends): once per page load, only when this account turned push on here, the
 * permission is still granted and the browser still holds a subscription.
 * Registering is idempotent for the same endpoint.
 */
export function usePushSessionRenewal() {
  const queryClient = useQueryClient();
  const { userId, enabled } = useNotificationScope();

  useEffect(() => {
    if (!enabled || renewedFor === userId) return;
    if (pushSupport() !== 'supported' || notificationPermission() !== 'granted') return;
    if (pushOwner.get() !== userId) return;
    renewedFor = userId;
    void (async () => {
      try {
        const subscription = await browserSubscription();
        const body = subscription ? toSubscriptionBody(subscription) : null;
        if (!body) return;
        await notificationsApi.subscribePush(body);
        await queryClient.invalidateQueries({
          queryKey: notificationKeys.pushSubscriptions(userId),
        });
      } catch (error) {
        logger.warn('Could not renew the push subscription', error);
      }
    })();
  }, [enabled, queryClient, userId]);
}
