import { Outlet, ScrollRestoration } from 'react-router';

import { NotificationsRealtime } from '@/features/notifications';

/**
 * Top-level route layout. The application shell (sidebar, header) is a nested
 * layout route; what must live on every page and survive navigation between
 * areas (the account's live notifications) is mounted here.
 */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <NotificationsRealtime />
      <ScrollRestoration />
    </>
  );
}
