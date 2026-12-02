import type { RouteObject } from 'react-router';

import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { lazyRoute } from '@/lib/router';

/** Region Managers of the Organization Manager area (children of the app shell at `/org`). */
export const routes: RouteObject[] = [
  {
    path: ORGANIZATION_ROUTES.REGION_MANAGERS,
    handle: { crumb: 'shell:nav.regionManagers' },
    lazy: lazyRoute(() => import('./pages/RegionManagersPage')),
  },
];
