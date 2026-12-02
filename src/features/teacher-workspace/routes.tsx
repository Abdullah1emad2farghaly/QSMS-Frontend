import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Pages of the Teacher area, children of the app shell at `/teacher` (guarded
 * by the app router: ready session, active role TEACHER acting in a school).
 * The school is always the session's active entity; ids in the paths only
 * name a record, which the API checks against the caller.
 */
export const teacherAreaRoutes: RouteObject[] = [
  {
    index: true,
    handle: { crumb: 'shell:nav.dashboard' },
    lazy: lazyRoute(() => import('./pages/TeacherDashboardPage')),
  },
  {
    path: 'groups',
    handle: { crumb: 'shell:nav.groups' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/TeacherGroupsPage')) },
      {
        path: ':groupId',
        handle: { crumb: 'groups:details.crumb' },
        children: [
          { index: true, lazy: lazyRoute(() => import('./pages/TeacherGroupPage')) },
          {
            path: 'students/:studentId',
            handle: { crumb: 'students:details.crumb' },
            lazy: lazyRoute(() => import('./pages/TeacherStudentPage')),
          },
          {
            path: 'sessions/:sessionId',
            handle: { crumb: 'academics:session.crumb' },
            lazy: lazyRoute(() => import('./pages/TeacherSessionPage')),
          },
        ],
      },
    ],
  },
  {
    path: 'schedule',
    handle: { crumb: 'shell:nav.schedule' },
    lazy: lazyRoute(() => import('./pages/TeacherSchedulePage')),
  },
];
