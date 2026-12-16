import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Reports of the School Manager area (the ACTIVE school only), children of
 * the app shell at `/school` (same guards as the area).
 */
export const routes: RouteObject[] = [
  {
    path: 'reports',
    handle: { crumb: 'shell:nav.reports' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ReportsOverviewPage')) },
      {
        path: 'attendance',
        handle: { crumb: 'schoolReports:pages.attendance.nav' },
        lazy: lazyRoute(() => import('./pages/AttendanceReportPage')),
      },
      {
        path: 'memorization',
        handle: { crumb: 'schoolReports:pages.memorization.nav' },
        lazy: lazyRoute(() => import('./pages/MemorizationReportPage')),
      },
      {
        path: 'revision',
        handle: { crumb: 'schoolReports:pages.revision.nav' },
        lazy: lazyRoute(() => import('./pages/RevisionReportPage')),
      },
      {
        path: 'evaluation',
        handle: { crumb: 'schoolReports:pages.evaluation.nav' },
        lazy: lazyRoute(() => import('./pages/EvaluationReportPage')),
      },
      {
        path: 'payment',
        handle: { crumb: 'schoolReports:pages.payment.nav' },
        lazy: lazyRoute(() => import('./pages/PaymentReportPage')),
      },
      {
        path: 'group',
        handle: { crumb: 'schoolReports:pages.group.nav' },
        lazy: lazyRoute(() => import('./pages/GroupReportPage')),
      },
      {
        path: 'student',
        handle: { crumb: 'schoolReports:pages.student.nav' },
        lazy: lazyRoute(() => import('./pages/StudentReportPage')),
      },
      {
        path: 'student-sessions',
        handle: { crumb: 'schoolReports:pages.studentSessions.nav' },
        lazy: lazyRoute(() => import('./pages/StudentSessionsReportPage')),
      },
      {
        path: 'teacher',
        handle: { crumb: 'schoolReports:pages.teacher.nav' },
        lazy: lazyRoute(() => import('./pages/TeacherReportPage')),
      },
      {
        path: 'parents',
        handle: { crumb: 'schoolReports:pages.parents.nav' },
        lazy: lazyRoute(() => import('./pages/ParentsReportPage')),
      },
      {
        path: 'parent',
        handle: { crumb: 'schoolReports:pages.parent.nav' },
        lazy: lazyRoute(() => import('./pages/ParentReportPage')),
      },
    ],
  },
];
