import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * The notifications page, a child of the app shell at `/notifications`
 * (guarded by the app router: a ready session, any role).
 */
export const routes: RouteObject[] = [
  {
    index: true,
    handle: { crumb: 'shell:nav.notifications' },
    lazy: lazyRoute(() => import('./pages/NotificationsPage')),
  },
];
