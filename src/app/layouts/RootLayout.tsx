import { Outlet, ScrollRestoration } from 'react-router';

/**
 * Top-level route layout. Deliberately empty: the application shell
 * (sidebar, header) is a later phase and will be a nested layout route.
 */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
