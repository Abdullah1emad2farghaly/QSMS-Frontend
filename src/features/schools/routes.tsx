import type { RouteObject } from 'react-router';

import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { lazyRoute } from '@/lib/router';

/**
 * Schools of the Organization Manager area, children of the app shell at
 * `/org` (same guards as the area: ready session, ORGANIZATION_MANAGER acting
 * in an organization). The school id in the URL only names a school; which
 * organization's schools may be seen always comes from the session.
 */
export const routes: RouteObject[] = [
  {
    path: ORGANIZATION_ROUTES.SCHOOLS,
    handle: { crumb: 'shell:nav.schools' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/SchoolsListPage')) },
      {
        path: 'new',
        handle: { crumb: 'schools:create.crumb' },
        lazy: lazyRoute(() => import('./pages/CreateSchoolPage')),
      },
      {
        path: ':schoolId',
        handle: { crumb: 'schools:details.crumb' },
        lazy: lazyRoute(() => import('./pages/SchoolDetailsPage')),
      },
    ],
  },
  {
    // A school request is a PENDING school: same API, its own review workflow.
    path: ORGANIZATION_ROUTES.SCHOOL_REQUESTS,
    handle: { crumb: 'shell:nav.schoolRequests' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/SchoolRequestsPage')) },
      {
        path: ':schoolId',
        handle: { crumb: 'schools:review.crumb' },
        lazy: lazyRoute(() => import('./pages/SchoolRequestReviewPage')),
      },
    ],
  },
];

/**
 * Pages of the School Manager area, children of the app shell at `/school`
 * (guarded by the app router: ready session, active role SCHOOL_MANAGER acting
 * in a school). The school is always the session's active entity.
 */
export const schoolAreaRoutes: RouteObject[] = [
  {
    index: true,
    handle: { crumb: 'shell:nav.dashboard' },
    lazy: lazyRoute(() => import('./pages/SchoolDashboardPage')),
  },
];
