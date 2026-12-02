import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Teachers of the School Manager area, children of the app shell at `/school`
 * (same guards as the area). The id in the URL only names a Teacher; which
 * school's Teachers may be seen always comes from the session.
 */
export const routes: RouteObject[] = [
  {
    path: 'teachers',
    handle: { crumb: 'shell:nav.teachers' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/TeachersListPage')) },
      {
        path: 'new',
        handle: { crumb: 'teachers:register.crumb' },
        lazy: lazyRoute(() => import('./pages/RegisterTeacherPage')),
      },
      {
        path: ':teacherId',
        handle: { crumb: 'teachers:details.crumb' },
        lazy: lazyRoute(() => import('./pages/TeacherDetailsPage')),
      },
    ],
  },
];
