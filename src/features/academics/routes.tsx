import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Pages of the "academics" feature. They belong to a record of another
 * feature, so the app nests them there (`route-config`):
 * - `groupSessionRoutes` under a group: `/school/groups/:groupId/sessions/:sessionId`;
 * - `studentRecordRoutes` under a student: `/school/students/:studentId/record`.
 * There is no school-wide attendance or academic list in the API, so there is
 * no menu entry of their own.
 */
export const groupSessionRoutes: RouteObject[] = [
  {
    path: 'sessions/:sessionId',
    handle: { crumb: 'academics:session.crumb' },
    lazy: lazyRoute(() => import('./pages/SessionPage')),
  },
];

export const studentRecordRoutes: RouteObject[] = [
  {
    path: 'record',
    handle: { crumb: 'academics:record.crumb' },
    lazy: lazyRoute(() => import('./pages/StudentRecordPage')),
  },
];
