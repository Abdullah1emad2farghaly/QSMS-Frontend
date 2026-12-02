import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Parents of the School Manager area, children of the app shell at `/school`
 * (same guards as the area). The id in the URL only names a Parent; which
 * school's Parents may be seen always comes from the session.
 */
export const routes: RouteObject[] = [
  {
    path: 'parents',
    handle: { crumb: 'shell:nav.parents' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ParentsListPage')) },
      {
        path: 'new',
        handle: { crumb: 'parents:register.crumb' },
        lazy: lazyRoute(() => import('./pages/RegisterParentPage')),
      },
      {
        path: ':parentId',
        handle: { crumb: 'parents:details.crumb' },
        lazy: lazyRoute(() => import('./pages/ParentDetailsPage')),
      },
    ],
  },
];
