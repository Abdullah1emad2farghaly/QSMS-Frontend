import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

import { PUBLIC_CREATION_ROUTES } from './constants/routes';

/**
 * Routes of the "public-creation" feature, consumed only by
 * src/app/router/route-config.ts. Open to everyone: the forms adapt to
 * whether a session exists (signed-in applicant vs new account).
 */
export const routes: RouteObject[] = [
  {
    path: PUBLIC_CREATION_ROUTES.REGISTER_ORGANIZATION,
    lazy: lazyRoute(() => import('./pages/RegisterOrganizationPage')),
  },
  {
    path: PUBLIC_CREATION_ROUTES.SUBMIT_SCHOOL,
    lazy: lazyRoute(() => import('./pages/SubmitSchoolPage')),
  },
];
