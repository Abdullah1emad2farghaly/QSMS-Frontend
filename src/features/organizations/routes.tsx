import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

import { ORGANIZATION_ROUTES } from './constants/routes';

/**
 * Routes of the Organization Manager area, rendered as children of the app
 * shell at `/org` (guarded by the app router: signed in, ready, active role
 * ORGANIZATION_MANAGER acting in an organization).
 * `handle.crumb` is a translation key shown in the shell's breadcrumbs.
 */
export const routes: RouteObject[] = [
  {
    index: true,
    handle: { crumb: 'shell:nav.dashboard' },
    lazy: lazyRoute(() => import('./pages/OrganizationDashboardPage')),
  },
  {
    path: ORGANIZATION_ROUTES.PROFILE,
    handle: { crumb: 'shell:nav.organizationProfile' },
    lazy: lazyRoute(() => import('./pages/OrganizationProfilePage')),
  },
];
