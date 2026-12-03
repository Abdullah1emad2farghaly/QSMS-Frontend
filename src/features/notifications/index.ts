/**
 * Public API of the "notifications" feature: the account's in-app
 * notifications, live over Socket.IO, and Web Push, for every role (Swagger tag
 * "Notifications", authentication only). The app mounts `NotificationsRealtime`
 * at its root, places the bell in the shell header, mounts the page at
 * `SHARED_ROUTES.NOTIFICATIONS` (through `./routes`) and, at startup, registers
 * what must happen before a sign-out (close the live channel, release push).
 */
export { NotificationBell } from './components/NotificationBell';
export { NotificationsRealtime } from './components/NotificationsRealtime';
export { releasePushOnSignOut } from './services/sign-out';
