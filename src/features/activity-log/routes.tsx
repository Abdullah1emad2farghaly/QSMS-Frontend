import type { RouteObject } from 'react-router';

import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { lazyRoute } from '@/lib/router';

/** The Organization Manager's activity log (child of the app shell at `/org`). */
export const routes: RouteObject[] = [
  {
    path: ORGANIZATION_ROUTES.ACTIVITY_LOG,
    handle: { crumb: 'shell:nav.activityLog' },
    lazy: lazyRoute(() => import('./pages/ActivityLogPage')),
  },
];
