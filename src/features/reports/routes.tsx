import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

import { REPORTS_ROUTES } from './constants/routes';

/** Reports of the Organization Manager area (children of the app shell at `/org`). */
export const routes: RouteObject[] = [
  {
    path: REPORTS_ROUTES.HUB,
    handle: { crumb: 'shell:nav.reports' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ReportsHubPage')) },
      {
        path: 'payment',
        handle: { crumb: 'reports:kinds.payment.title' },
        lazy: lazyRoute(() => import('./pages/PaymentReportPage')),
      },
      {
        path: 'attendance',
        handle: { crumb: 'reports:kinds.attendance.title' },
        lazy: lazyRoute(() => import('./pages/AttendanceReportPage')),
      },
      {
        path: 'memorization',
        handle: { crumb: 'reports:kinds.memorization.title' },
        lazy: lazyRoute(() => import('./pages/MemorizationReportPage')),
      },
      {
        path: 'revision',
        handle: { crumb: 'reports:kinds.revision.title' },
        lazy: lazyRoute(() => import('./pages/RevisionReportPage')),
      },
      {
        path: 'evaluation',
        handle: { crumb: 'reports:kinds.evaluation.title' },
        lazy: lazyRoute(() => import('./pages/EvaluationReportPage')),
      },
      {
        path: 'student',
        handle: { crumb: 'reports:kinds.student.title' },
        lazy: lazyRoute(() => import('./pages/StudentReportPage')),
      },
      {
        path: 'group',
        handle: { crumb: 'reports:kinds.group.title' },
        lazy: lazyRoute(() => import('./pages/GroupReportPage')),
      },
      {
        path: 'teacher',
        handle: { crumb: 'reports:kinds.teacher.title' },
        lazy: lazyRoute(() => import('./pages/TeacherReportPage')),
      },
      {
        path: 'parents',
        handle: { crumb: 'reports:kinds.parents.title' },
        lazy: lazyRoute(() => import('./pages/ParentsReportPage')),
      },
      {
        path: 'parent',
        handle: { crumb: 'reports:kinds.parent.title' },
        lazy: lazyRoute(() => import('./pages/ParentReportPage')),
      },
    ],
  },
];
