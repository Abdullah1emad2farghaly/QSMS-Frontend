import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Exams of the School Manager area (Module 30), children of the app shell at
 * `/school` (same guards as the area).
 */
export const routes: RouteObject[] = [
  {
    path: 'exams',
    handle: { crumb: 'shell:nav.exams' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ExamsListPage')) },
      {
        path: 'new',
        handle: { crumb: 'exams:create.crumb' },
        lazy: lazyRoute(() => import('./pages/CreateExamPage')),
      },
      {
        path: ':examId',
        handle: { crumb: 'exams:details.crumb' },
        lazy: lazyRoute(() => import('./pages/ExamDetailsPage')),
      },
    ],
  },
];
