import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Students of the School Manager area, children of the app shell at `/school`
 * (same guards as the area). The id in the URL only names a student; which
 * school's students may be seen always comes from the session. Pages that
 * belong to a student but to another feature (the attendance and academic
 * record) are added under the student by the app (`studentChildren`).
 */
export function createRoutes({
  studentChildren = [],
}: { studentChildren?: RouteObject[] } = {}): RouteObject[] {
  return [
    {
      path: 'students',
      handle: { crumb: 'shell:nav.students' },
      children: [
        { index: true, lazy: lazyRoute(() => import('./pages/StudentsListPage')) },
        {
          path: 'new',
          handle: { crumb: 'students:register.crumb' },
          lazy: lazyRoute(() => import('./pages/RegisterStudentPage')),
        },
        {
          path: ':studentId',
          handle: { crumb: 'students:details.crumb' },
          children: [
            { index: true, lazy: lazyRoute(() => import('./pages/StudentDetailsPage')) },
            ...studentChildren,
          ],
        },
      ],
    },
  ];
}

export const routes: RouteObject[] = createRoutes();
