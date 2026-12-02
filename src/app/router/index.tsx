import { createBrowserRouter, RouterProvider } from 'react-router';

import { routeConfig } from './route-config';

const router = createBrowserRouter(routeConfig);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
