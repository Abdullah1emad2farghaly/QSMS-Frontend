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
  {
    path: 'exams',
    handle: { crumb: 'shell:nav.exams' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/TeacherExamsPage')) },
      {
        path: ':examId',
        handle: { crumb: 'exams:details.crumb' },
        children: [
          { index: true, lazy: lazyRoute(() => import('./pages/TeacherExamPage')) },
          {
            path: 'groups/:groupId',
            handle: { crumb: 'teacherWorkspace:exams.group.crumb' },
            lazy: lazyRoute(() => import('./pages/TeacherExamGroupPage')),
          },
        ],
      },
    ],
  },
  {
    path: 'mushaf',
    handle: { crumb: 'shell:nav.mushaf' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/TeacherMushafPage')) },
      {
        path: 'surahs/:surah',
        handle: { crumb: 'quran:reader.surahCrumb' },
        lazy: lazyRoute(() => import('./pages/TeacherMushafSurahPage')),
      },
      {
        path: 'pages/:page',
        handle: { crumb: 'quran:reader.pageCrumb' },
        lazy: lazyRoute(() => import('./pages/TeacherMushafPagePage')),
      },
    ],
  },
];
