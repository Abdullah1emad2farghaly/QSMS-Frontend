import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Pages of the Parent area, children of the app shell at `/parent` (guarded
 * by the app router: ready session, active role PARENT, which acts in no
 * entity). Every page reads the caller's own records; the API checks them.
 * The dashboard's crumb sits on a pathless route so that a child's page links
 * back to it.
 */
export const parentAreaRoutes: RouteObject[] = [
  {
    handle: { crumb: 'shell:nav.dashboard' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ParentDashboardPage')) },
      {
        path: 'children/:studentId',
        handle: { crumb: 'parentPortal:child.crumb' },
        lazy: lazyRoute(() => import('./pages/ParentChildPage')),
      },
    ],
  },
  {
    path: 'exams',
    handle: { crumb: 'shell:nav.exams' },
    lazy: lazyRoute(() => import('./pages/ParentExamsPage')),
  },
  {
    path: 'reports',
    handle: { crumb: 'shell:nav.reports' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ParentReportsPage')) },
      {
        path: 'children/:studentId',
        handle: { crumb: 'parentPortal:reports.childCrumb' },
        children: [
          { index: true, lazy: lazyRoute(() => import('./pages/ParentChildReportPage')) },
          {
            path: 'sessions',
            handle: { crumb: 'parentPortal:reports.sessionsCrumb' },
            lazy: lazyRoute(() => import('./pages/ParentChildSessionsPage')),
          },
        ],
      },
    ],
  },
];
