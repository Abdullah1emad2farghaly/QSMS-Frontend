import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/** The active school's activity log (child of the app shell at `/school`). */
export const routes: RouteObject[] = [
  {
    path: 'activity',
    handle: { crumb: 'shell:nav.activityLog' },
    lazy: lazyRoute(() => import('./pages/SchoolActivityPage')),
  },
];
