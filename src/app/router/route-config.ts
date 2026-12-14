import { createElement } from 'react';
import type { RouteObject } from 'react-router';

import { AppShell } from '@/app/layouts/AppShell';
import { RootLayout } from '@/app/layouts/RootLayout';
import HomeRedirect from '@/app/pages/HomeRedirect';
import NotFoundPage from '@/app/pages/NotFoundPage';
import { PageLoader } from '@/components/feedback';
import { SHARED_ROUTES } from '@/constants/routes';
import { AuthBootstrap, RequireAuth, RequireRole } from '@/features/auth';
import { routes as authRoutes } from '@/features/auth/routes';
import { routes as billingRoutes } from '@/features/billing/routes';
import { routes as examRoutes } from '@/features/exams/routes';
import { routes as importRoutes } from '@/features/excel-import/routes';
import { routes as landingRoutes } from '@/features/landing/routes';
import { routes as notificationRoutes } from '@/features/notifications/routes';
import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { groupSessionRoutes, studentRecordRoutes } from '@/features/academics/routes';
import { createRoutes as createGroupRoutes } from '@/features/groups/routes';
import { routes as organizationRoutes } from '@/features/organizations/routes';
import { PARENT_AREA_ROUTES } from '@/features/parent-portal';
import { parentAreaRoutes } from '@/features/parent-portal/routes';
import { routes as parentRoutes } from '@/features/parents/routes';
import { routes as activityLogRoutes } from '@/features/activity-log/routes';
import { routes as publicCreationRoutes } from '@/features/public-creation/routes';
import { routes as regionManagerRoutes } from '@/features/region-managers/routes';
import { routes as reportRoutes } from '@/features/reports/routes';
import { routes as schoolActivityRoutes } from '@/features/school-activity/routes';
import { routes as schoolReportRoutes } from '@/features/school-reports/routes';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { schoolAreaRoutes, routes as schoolRoutes } from '@/features/schools/routes';
import { createRoutes as createStudentRoutes } from '@/features/students/routes';
import { TEACHER_AREA_ROUTES } from '@/features/teacher-workspace';
import { teacherAreaRoutes } from '@/features/teacher-workspace/routes';
import { routes as teacherRoutes } from '@/features/teachers/routes';

import { RouteErrorBoundary } from './RouteErrorBoundary';
import { ROUTES } from './routes';

/**
 * Business areas rendered inside the app shell. Each area is guarded twice:
 * a ready session (password changed, role and entity chosen), then the ACTIVE
 * role (and entity kind) the area belongs to. Later roles add their area here.
 * The notifications page belongs to every role: a ready session is enough.
 */
const shellAreas: RouteObject[] = [
  {
    element: createElement(RequireAuth, { allow: ['ready'] }),
    children: [
      {
        element: createElement(RequireRole, {
          role: 'ORGANIZATION_MANAGER',
          entityKind: 'ORGANIZATION',
        }),
        children: [
          {
            path: ORGANIZATION_ROUTES.HOME,
            Component: AppShell,
            children: [
              ...organizationRoutes,
              ...schoolRoutes,
              ...regionManagerRoutes,
              ...reportRoutes,
              ...activityLogRoutes,
            ],
          },
        ],
      },
      {
        element: createElement(RequireRole, { role: 'SCHOOL_MANAGER', entityKind: 'SCHOOL' }),
        children: [
          {
            path: SCHOOL_AREA_ROUTES.HOME,
            Component: AppShell,
            children: [
              ...schoolAreaRoutes,
              // A student's record and a session's page belong to "academics";
              // they are nested under the student and the group they are about.
              ...createStudentRoutes({ studentChildren: studentRecordRoutes }),
              ...parentRoutes,
              ...teacherRoutes,
              ...createGroupRoutes({ groupChildren: groupSessionRoutes }),
              ...examRoutes,
              ...billingRoutes,
              ...schoolReportRoutes,
              ...importRoutes,
              ...schoolActivityRoutes,
            ],
          },
        ],
      },
      {
        // The Teacher acts in ONE school (the session's active entity), like the School Manager.
        element: createElement(RequireRole, { role: 'TEACHER', entityKind: 'SCHOOL' }),
        children: [
          {
            path: TEACHER_AREA_ROUTES.HOME,
            Component: AppShell,
            children: [...teacherAreaRoutes],
          },
        ],
      },
      {
        // The account's notifications: every role, in the same shell (no role guard).
        path: SHARED_ROUTES.NOTIFICATIONS,
        Component: AppShell,
        children: [...notificationRoutes],
      },
      {
        // The Parent acts in no entity: every page is about the caller's own children.
        element: createElement(RequireRole, { role: 'PARENT', entityKind: null }),
        children: [
          {
            path: PARENT_AREA_ROUTES.HOME,
            Component: AppShell,
            children: [...parentAreaRoutes],
          },
        ],
      },
    ],
  },
];

/**
 * Feature route registry — the only place features are wired into the app.
 *
 * To register a feature:
 *   import { routes as thingsRoutes } from '@/features/things/routes';
 *   export const featureRoutes: RouteObject[] = [...thingsRoutes];
 *
 * Every feature route renders inside AuthBootstrap, so the session is
 * restored before any guard decides where the user may go.
 */
export const featureRoutes: RouteObject[] = [...authRoutes, ...publicCreationRoutes, ...shellAreas];

export const routeConfig: RouteObject[] = [
  {
    id: 'root',
    path: ROUTES.HOME,
    Component: RootLayout,
    ErrorBoundary: RouteErrorBoundary,
    HydrateFallback: PageLoader,
    children: [
      {
        Component: AuthBootstrap,
        children: [
          // `/`: the landing page for signed-out visitors, otherwise on to the user's home.
          { Component: HomeRedirect, children: landingRoutes },
          ...featureRoutes,
          // Eager: it is also rendered by RouteErrorBoundary for 404 responses.
          { path: ROUTES.NOT_FOUND, Component: NotFoundPage },
        ],
      },
    ],
  },
];
