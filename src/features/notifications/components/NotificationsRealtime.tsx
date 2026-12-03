import { useNotificationsLive } from '../hooks/useNotifications';
import { usePushSessionRenewal } from '../hooks/usePush';
import { useRealtimeConnection } from '../hooks/useRealtimeConnection';

/**
 * Mounted once at the app's root (every page, every role): the live channel
 * (Socket.IO), the service worker's "a push arrived" messages, and the renewal
 * of this account's Web Push subscription after signing in again. Renders nothing.
 */
export function NotificationsRealtime() {
  useRealtimeConnection();
  useNotificationsLive();
  usePushSessionRenewal();
  return null;
}
