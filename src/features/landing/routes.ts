import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Routes of the "landing" feature, consumed only by src/app/router/route-config.ts.
 * The page is the index of `/` under HomeRedirect, which renders it for
 * signed-out visitors and sends everyone else on to their home.
 */
export const routes: RouteObject[] = [
  { index: true, lazy: lazyRoute(() => import('./pages/LandingPage')) },
];
