import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Pages of the Teacher area, children of the app shell at `/teacher` (guarded
 * by the app router: ready session, active role TEACHER acting in a school).
 * The school is always the session's active entity.
 */
export const teacherAreaRoutes: RouteObject[] = [
  {
    index: true,
    handle: { crumb: 'shell:nav.dashboard' },
    lazy: lazyRoute(() => import('./pages/TeacherDashboardPage')),
  },
];
