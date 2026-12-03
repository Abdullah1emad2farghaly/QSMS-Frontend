import { onBeforeSignOut } from '@/features/auth';

import { notificationsApi } from '../api/notifications.api';
import { closeActiveRealtime } from './realtime';
import { browserSubscription } from './web-push';

/**
 * Before a deliberate sign-out, while the token is still valid, as the backend
 * asks: the live channel is closed, and this browser's Web Push subscription
 * is removed from the account. The browser keeps its subscription and the
 * record of who turned push on, so the same account signing in again gets its
 * notifications back; anyone else must turn them on themselves. Idempotent.
 */
export function releasePushOnSignOut(): () => void {
  return onBeforeSignOut(async () => {
    closeActiveRealtime();
    const subscription = await browserSubscription();
    if (subscription) await notificationsApi.unsubscribePush(subscription.endpoint);
  });
}
